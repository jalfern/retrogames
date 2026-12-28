// SSX — art.js : every pixel synthesized — except the hero rider (#548): a
// real CC0 rigged character (KayKit Adventurers "Rogue_Hooded", see
// public/models/characters/LICENSE.txt) loaded with GLTFLoader and posed per-frame
// from the sim. The mountain is a vertex-coloured ribbon built straight from
// course.js geometry (so the painted slope IS the ridden slope), rails glow,
// the city hums, and riders are articulated rigs that crouch, grab, spin,
// flip and tumble.
//
// #638 mountain feel: smooth analytic snow shading (hollows darken blue, crests
// catch the sun, wind-grain without speckle), a summit horizon of distant
// peaks under a gradient sky, and slope props from the shared model shelf
// (#637) with primitive fallbacks so the game never waits on the network.

import * as THREE from 'three'
import { slopePos, terrainY, featureLift, sceneryPlan, outcropAt, gapAt, GAP_DEPTH, GAP_X, chuteAt, DS } from './course.js'
import { GRAB_POSES } from './sim.js'

// wide grid: past the piste edge the slope keeps going — shoulders, ridges —
// so the camera never sees the mesh end. Rows start behind the summit so the
// start gate sits on painted snow too (the sim rides s<0; paint must match).
const COLS = [-26, -22, -19, -16, -13, -11, -9, -7, -5.5, -4.2, -3.2, -2.75, -2.2, -1.75, -1.3, -1.15, -1.05, -1.0, -0.5, 0, 0.5, 1.0, 1.05, 1.15, 1.3, 1.75, 2.2, 2.75, 3.2, 4.2, 5.5, 7, 9, 11, 13, 16, 19, 22, 26]
const ROW_BACK = -12
export const GRIDS = { COLS, ROW_BACK }

const hash = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v) }
const smooth01 = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u) }
const clamp255 = (v) => Math.max(0, Math.min(255, v))

export const THEMES = {
    day: {
        sky: 0x8fc4f2, skyTop: 0x4a86c8, fog: 0xc9d9ec, fogD: 0.0009,
        sun: 0xfff3d0, hemiSky: 0xbfd8f2, hemiGround: 0xdfe8f2,
        snowA: [248, 250, 255], snowB: [186, 206, 236],
        shadow: [150, 168, 212], edge: [70, 190, 240], rock: [42, 35, 31], rock2: [20, 17, 16],
        ice: [105, 165, 230],
        lane: [97, 117, 173],
        // #7846: halfpipe identity — waxed transition blue (built wall, not
        // snow hump) and the bright coping strip at the wall crest. Day snow
        // is near-white, so both must out-counter it: a saturated packed blue
        // and a cyan-ice edge.
        pipeWall: [70, 110, 180], pipeCope: [140, 225, 255],
        capSnow: [252, 254, 255],
        peak: [92, 102, 132], peakSun: [225, 232, 245], peakRock: [58, 64, 96],
    },
    night: {
        sky: 0x0a0c22, skyTop: 0x04051a, fog: 0x101436, fogD: 0.0016,
        sun: 0x8090ff, hemiSky: 0x2a3070, hemiGround: 0x141838,
        snowA: [96, 110, 190], snowB: [56, 64, 140],
        shadow: [22, 28, 72], edge: [255, 60, 200], rock: [20, 14, 11], rock2: [8, 6, 5],
        ice: [88, 138, 220],
        lane: [26, 48, 92],
        // #7846: night snow is dark, so the waxed wall rides LIGHTER than the
        // piste (moonlit wax) and the coping is cold bright ice.
        pipeWall: [160, 190, 250], pipeCope: [215, 235, 255],
        capSnow: [150, 160, 215],
        peak: [30, 34, 78], peakSun: [56, 62, 120], peakRock: [18, 20, 48],
    },
    dusk: {
        sky: 0xff9a5c, skyTop: 0x6a4a9c, fog: 0xf2a878, fogD: 0.0012,
        sun: 0xffd0a0, hemiSky: 0xffc8a0, hemiGround: 0xe0b0c0,
        snowA: [255, 224, 214], snowB: [206, 156, 186],
        shadow: [118, 88, 158], edge: [255, 90, 60], rock: [19, 10, 8], rock2: [7, 3, 4],
        ice: [128, 148, 224],
        lane: [97, 117, 173],
        // #7846: cool blue against the pink dusk snow — the wall reads built.
        pipeWall: [86, 108, 186], pipeCope: [140, 220, 250],
        capSnow: [255, 238, 228],
        peak: [128, 76, 92], peakSun: [255, 200, 170], peakRock: [76, 46, 66],
    },
}

// #8815: kicker-lip tell strength per theme — see surfaceInfo. The stroke
// inverts like the #7846 coping: a dark fold-shadow crease by day (day snow
// clips the +15 % lift pop to white, so only a darker edge reads, and the
// open-face whiteness guard caps blue-cast), a bright coping streak at night
// where the snow is dark, and a dark purple fold at dusk where the snow is
// bright pink and even a full-mix coping cannot read against it. The values are
// fence-measured, not taste: the #638 continuity fences (ssxterraincheck,
// ssxmountaincheck — both day course only) sample x on a 0.2 grid and budget
// 42 luma per step, so a deep band's depth is bought with LIP_FEATHER width:
// their worst step is 0.2·(base−band)/F. And depth is not taste either — the
// render curve is FLAT over day-snow albedo (a pinned chase shot with a
// black-albedo control row measures node 173 and node 250 both displaying
// ≈200 luma, while node 0 displays ≈126), so a band that is to READ at chase
// distance must sit below node ≈150. Day therefore mixes to a node-110 crease
// across a node-1.0-wide fold: a ≈37-luma fence step with margin. Re-run
// scripts/ssxterraincheck + ssxmountaincheck before touching these.
const LIP_TELL = { day: 1.0, night: 0.45, dusk: 0.85 }
// Lateral falloff width (piste units, linear from the kicker centreline) —
// see LIP_TELL: the fold is wide because the fences' 0.2 grid leaves no
// margin at day depth with a tight skirt.
const LIP_FEATHER = 1.0

// #665: sun/moon sits in the chase-cam's upper third — anchored to the rider's
// heading (the sky group never rotates, and the centreline does). az = angle
// left of the view axis, el = elevation. day lifts the disc into the frame.
export const SUN = {
    day: { az: -0.52, el: 0.3 },
    night: { az: -0.52, el: 0.3 },
    dusk: { az: -0.6, el: 0.2 },
}

// #665: fresh carve grooves run deeper than the groomed track so the two
// lines read apart when both are new (ssxmountaincheck pins the gap).
// #685: a packed-snow albedo lip flanks each dark line — compressed snow
// catches a touch of light — so the groove reads as cut into the surface
// instead of an ink quad pasted on it.
export const GROOVE = { color: [0.05, 0.07, 0.13], alpha: 0.66, lipColor: [0.38, 0.46, 0.68], lipAlpha: 0.30 }
// #8240: 0.12 washed out at chase distance — the groomed line vanished into
// the snowfield. 0.24 pressed-snow darkening (cap 0.26: the groove pin above
// needs GROOVE.alpha - TRACK_DARKEN >= 0.4) against a wider, less-blue target.
export const TRACK_DARKEN = 0.24

// #3900: sastrugi cords bite harder the flatter the face (grad below `loose`
// is fully open snow, `tight` metres steeper and they fade to the base
// amplitude that rock and shoulders already carry). Pinned by ssxterraincheck.
// #6911: cords re-tuned from thin scribble to broad drift — longer wavelength
// and a touch more amplitude; per-step luma delta stays inside the #638
// continuity budget (ssxmountaincheck's ≤42-per-scan fence).
export const SASTRUGI = { base: 0.03, open: 0.075, loose: 0.12, tight: 0.22 }

// #911: crevasse interiors read as ice, not one flat dark ramp — the vertical
// faces carry an ice-blue tint (per theme, so night ice stays moonlit), the
// floor goes cold and dark with depth, and a bright crest line at the danger
// edge marks both the hole mouth and the safe skirt beyond it. The sink is
// featureLift-carried, so the whole read lives in surfaceInfo — pinned by
// ssxterraincheck.
export const CREVASSE = {
    wallT: 0.52,      // how hard the wall columns pull to the ice blue
    floorT: 0.20,     // cold cast riding the depth falloff
    lipBoost: 1.6,    // crest-line lift — it must beat the sink luma ramp
    lipIn: 0.10,      // crest falls away toward the floor over this x span
    lipOut: 0.16,     // ...and toward the rim over this one
    deep: [26, 48, 92],
}

// #911: the speed-streak intensity law. Past ~90 km/h streaks stream the
// screen edges, a held boost lifts them, and an express chute lights them up
// at far lower speed — the trough's own speed cue while expressAt > 1.
// #10545 (scout round 20): the plain race tuck — the dominant state of a
// heat, 100-115 km/h — rode the old /35 ramp with no floor (K 0.3-0.7), so
// the cue only ever arrived under boost (+0.55) or a chute (+0.85): a day
// tuck at 102 km/h streamed nothing past the camera and the hill read slow.
// Above the 90 threshold the law now opens at 0.45 and ramps /40: a plain
// tuck at 95 reads (K 0.58), at 102 strongly (0.75), and under 90 stays dead
// exactly as #911 seated it. The boost and chute terms ride on top unchanged.
export function speedStreakK(kmh, boost, inChute) {
    const base = kmh > 90 ? 0.45 + (kmh - 90) / 40 : 0
    return base + (boost ? 0.55 : 0) + (inChute ? 0.85 : 0)
}

// #10545: the ribbon's half-width was a world-unit constant (ink.size * 0.09),
// so apparent thickness fell with distance — at z=-40 the cue was a 1px
// hairline and the field read as sparse scratches with only the near ribbons
// (the open-sky crossers) visible. Screen thickness is hw/|z| * H/(2 tan vFOV/2);
// a half-width that rides |z| keeps every ribbon at ONE screen weight — a warp
// field at one motion language, not a scratch field. Pure table, the #10430
// ink precedent: the width law lives beside the intensity law it dresses.
export function streakHalfWidth(z, inkSize) {
    const d = Math.abs(z) || 6
    return Math.max(0.05, inkSize * 0.0127 * d)
}

// #9860: the speed-streak INK law — the half #911 never had. Additive pale
// ink over the day theme's near-white slope and sky (#f4f8ff snow, bright
// sky) clamps to white at EVERY opacity speedStreakK ever computes
// (additive light on a saturated background adds nothing), so the peripheral
// speed cue was dead on the brightest mountain set: a day-ride at 100 km/h
// saw nothing stream past the camera. Day therefore rides a dark steel ink
// under NormalBlending — contrast over white at the law's own opacities.
// Night and dusk skies are dark/mid and keep the additive pale glow they
// always read against — their ink is white, so the line's own pale colour
// passes through untouched. #10430 item 3: the field draws blur LINES (a
// tail along the stream axis) rather than round dots, so the night cue has a
// motion language of its own and no longer reads as the snow-sparkle field;
// `size` is now the ink WEIGHT that scales the ribbon's length and width —
// day's cue stays the heavier of the two. Pure table, the trickPreview
// precedent: the ink lives beside the intensity law it dresses.
export function streakInk(theme) {
    return theme === 'day'
        ? { additive: false, rgb: [0.20, 0.30, 0.48], size: 0.85 }
        : { additive: true, rgb: [1, 1, 1], size: 0.5 }
}

// #685: which riders throw spray. The player always has; the CPU field used
// to cut through snow silently. Carving hard on the snow kicks powder.
export function cpuSprayCount(r) {
    if (!r || r.air || r.tumble > 0 || r.v <= 8) return 0
    if (Math.abs(r.steerSm) < 0.45) return 0
    return 1 + Math.min(1, Math.floor((r.v - 8) / 10))
}

// #685: landing voice splits crust vs powder — a hard steep (icy) face gets a
// shorter, sharper, louder swish; soft ground stays the muffled thuff.
export function landingSound(grad, v) {
    const crust = grad > 0.34
    return crust
        ? { crust: true, dur: 0.05, vol: 0.11 + Math.min(0.04, v * 0.0015), swish: [1500, 520] }
        : { crust: false, dur: 0.09, vol: 0.075 + Math.min(0.03, v * 0.001), swish: null }
}

// #791 slice 7: the carve reads the snow under the board. Icy crust swishes
// brighter, thinner and louder than deep powder — the #685 landing split
// extended to the continuous edge sound, so steep icy sections hiss and
// soft sections stay a low wash. Pure: ssxterraincheck grades it.
export function carveVoice(grad, v, s) {
    const icy = smooth01((grad - 0.18) * 3.5)
    return {
        icy: grad > 0.3,
        icyT: icy,
        dur: 0.12 - icy * 0.05,
        vol: Math.min(0.1, 0.02 + s * 0.028 + v * 0.0012 + icy * 0.014),
        cutoff: 650 + v * 40 + s * 350 + icy * 900,
    }
}

// #780 feel pass — pure view constants so the harness can grade them in Node.
// The heat should open STANDING ON TOP OF THE MOUNTAIN, not in the chase-cam
// tunnel: during the countdown the camera parks high and far with a slow pan,
// the valley falling away below, then swoops into chase at GO. Values must
// dominate the chase-cam rig in index.jsx (back 9.5, up ≤5.2, look 16, fov 66
// at rest) — ssxcheck pins the gap so a "vista" can never shrink back to a
// tunnel.
export const START_VISTA = { back: 30, up: 13, look: 70, fov: 80, drift: 0.5, drop: 6 }

// One original big-beat bed per mountain theme (melodies live in
// AudioController.MUSIC); MUSIC_STEP is the resting tempo the cabinet lifts
// with your speed — pinned equal to the track's own step by ssxcheck.
export const MUSIC_TRACKS = { day: 'ssxDay', night: 'ssxNight', dusk: 'ssxDusk' }
export const MUSIC_STEP = { ssxDay: 0.115, ssxNight: 0.13, ssxDusk: 0.145 }

// #685: the geometric wall-top rim is smooth; small non-physics shards along
// the high rock rim break the skyline the way the gully teeth do. Pure data
// so the harness can grade placement without a DOM.
export function rimJagPlan(course) {
    const out = []
    for (let s = 80; s < course.N * DS - 60; s += DS * 3) {
        for (const x of [4.5, 5.5, 6.5, -4.5, -5.5, -6.5]) {
            const inf = surfaceInfo(course, s, x)
            if (inf.above > 10 && inf.rockT > 0.5 && inf.crest > 0.4) {
                const h = hash(s * 0.37 + x * 7.1)
                out.push({ s, x, h: 0.5 + h * 1.8, w: 0.6 + hash(s * 0.11 + x * 3.3) * 1.2, rot: h * Math.PI })
                if (out.length >= 240) return out
            }
        }
    }
    return out
}

// ---- real surfaces (#669) ---------------------------------------------------
// Slope magnitude in world m/m from terrain differences — the analytic terms
// are not worth differentiating by hand. #669: measured on the NATURAL
// surface (terrainY − featureLift), same rule as the #638 laplacian — kicker
// and pipe flanks are built features and must not read as exposed rock.
// Lateral x-units are 9 m.
export function slopeAt(c, s, x) {
    const nat = (ss, xx) => terrainY(c, ss, xx) - featureLift(c, ss, xx)
    // ±3 m along s averages the short mogul wave (rock must not flicker on as
    // riders cross each bump); lateral stays fine — cliff faces are lateral
    const gy = (nat(s + 3, x) - nat(s - 3, x)) / 6
    const gx = (nat(s, x + 0.05) - nat(s, x - 0.05)) / 0.1 / 9
    return Math.hypot(gy, gx)
}

// Crag bands: strata stripes folded along the run. Where a face sits high
// above the piste these bands break the snow into alternating snow/rock layers
// — the crag-and-snow banding of a real alpine wall.
function cragBands(s, x) {
    const fold = 0.9 * Math.sin(s * 0.017 + x * 0.9 + 2.0) + 0.45 * Math.sin(s * 0.031 - x * 0.4)
    const b = fold + 0.55 * Math.sin(s * 0.23 + x * 1.3 + fold * 2)
    return smooth01((b - 0.1) * 2.2)
}

// Fracture: blocky cell hash so a rock face reads as broken plates, and
// bedding: dark planes every ~2 m of height, both only ever seen through
// the rock blend.
const fracture = (s, x) => hash(Math.floor(s / 10.3) * 31.7 + Math.floor(x * 1.7) * 7.9 + 3.1)
const bedding = (y, s, x) => {
    const fold = 0.8 * Math.sin(s * 0.017 + x * 1.3)
    return smooth01(Math.abs(Math.sin(y * 0.9 + fold)) * 2.6) * 0.8
        + 0.2 * Math.abs(Math.sin(y * 3.3 + fold * 2.3))
}

// #685: coarse strata blocks (~18 m along the run) carried in the rock colour
// itself. The fracture/bedding motifs are ~1-3 m and average away under
// mipmapping on distant cliffs, washing walls to one grey; these wide light/
// dark slabs keep the walls broken-looking from the chase-cam.
export function rockStrata(s, x) {
    const fold = 0.9 * Math.sin(s * 0.017 + x * 0.9 + 2.0)
    return 0.5 + 0.5 * Math.sin(s * 0.34 + x * 0.62 + fold * 2.4)
}

// Everything the surface look needs at one point: base colour plus the
// blend values the sparkle layer reads. snowColor() is the rgb face of it.
export function surfaceInfo(c, s, x) {
    const T = THEMES[c.theme]
    const a = Math.abs(x)
    const y = terrainY(c, s, x)
    // hollow / crest from the laplacian of the NATURAL surface only — kickers
    // and pipe lips are built features and must not read as snow hollows
    const nat = (ss, xx) => terrainY(c, ss, xx) - featureLift(c, ss, xx)
    const above = nat(s, x) - nat(s, 0)
    const lap = (nat(s - 3, x) + nat(s + 3, x) + nat(s, x - 0.4) + nat(s, x + 0.4)) / 4 - nat(s, x)
    const hollow = smooth01(lap * 2.4)
    const crest = smooth01(-lap * 2.4)
    // #12189 item 2: the ±3 m laplacian window vanishes on the smooth mid-ground
    // ahead of the chase cam, so the slope between rider and horizon read as a
    // white void — hollows/crests only ever fired on the near bumps. A wide
    // window (±14 m along, ±1.5 lateral units) catches the broad swells those
    // ridges ride on: hollows there darken toward the same shadow target as the
    // drift troughs, crests lift a hair brighter. Colour only, like #844.
    const lapW = (nat(s - 14, x) + nat(s + 14, x) + nat(s, x - 1.5) + nat(s, x + 1.5)) / 4 - nat(s, x)
    const hollowW = smooth01(lapW * 1.6)
    const crestW = smooth01(-lapW * 1.6)
    // trough target: shadow with its blue excess halved — dark enough to
    // survive the sun clip, but the open-face whiteness guard (ssxmountaincheck:
    // b-r < 40 on the day course) only had ~1 luma of headroom before #6363
    const dd = T.shadow[2] - 0.55 * (T.shadow[2] - T.shadow[0])
    // wind grain: crossed slow sines, never speckle
    const grain = 0.5 + 0.5 * Math.sin(s * 0.09 + x * 1.9) * Math.sin(s * 0.041 - x * 0.7 + 2.0)
    // #8240: the off-piste push used to saturate at 2.2 m — every pixel of the
    // ±26 m field took a constant +0.45 step toward snowB and the open snow
    // read as flat grey-blue paper. A soft ramp capped at 0.24 keeps the
    // "bluer away from the groomed line" depth cue without the wash.
    const t = Math.max(0, Math.min(1, 0.55 * grain + 0.24 * smooth01(a / 3)))
    let rgb = [
        T.snowA[0] + (T.snowB[0] - T.snowA[0]) * t,
        T.snowA[1] + (T.snowB[1] - T.snowA[1]) * t,
        T.snowA[2] + (T.snowB[2] - T.snowA[2]) * t,
    ]
    // hollows: darken and pull blue; crests: burn slightly white. #665: the
    // constant blue shadow was a floor under every pixel — an icy cyan wash on
    // open faces near the camera. The cast now rides the hollow term so flat,
    // open snow stays near-white and the blue lives where it belongs.
    const sh = 0.05 + 0.7 * hollow
    rgb = rgb.map((v, k) => v * (1 - sh) + T.shadow[k] * sh * (k === 2 ? 1 + 0.12 * hollow : 1))
    rgb = rgb.map((v) => v * (1 - 0.20 * hollow) * (1 + 0.18 * crest))
    // the wide swells carry the same motif at chase distance: troughs mix toward
    // the blue-excess-halved shadow (dd), crests burn a hair white
    const shW = 0.40 * hollowW
    rgb = rgb.map((v, k) => v * (1 - shW) + (k === 2 ? dd : T.shadow[k]) * shW)
    rgb = rgb.map((v) => v * (1 + 0.14 * crestW))
    // wind ripples (sastrugi): low-frequency cords across the face. #3900:
    // at one flat ~2 % the cords washed to near-uniform pale grey on the open
    // racing face, so amplitude now scales with flatness — open snow shows the
    // cords, steep/rock ground keeps its own texture. Amplitude stays inside
    // the #638 continuity budget (≈4 luma per 0.2 m scan across the piste).
    const grad = slopeAt(c, s, x)
    const flatK = 1 - smooth01((grad - SASTRUGI.loose) / SASTRUGI.tight)
    const rip = Math.sin(s * 0.3 + x * 0.5 + c.rollPhase) + 0.5 * Math.sin(s * 0.62 - x * 0.22 + 1.3)
    rgb = rgb.map((v) => v * (1 + (SASTRUGI.base + (SASTRUGI.open - SASTRUGI.base) * flatK) * rip))
    // small lumps: soft bump field, lit on one flank and shaded on the other
    const bx = Math.sin(x * 2.7 + s * 0.11) * Math.cos(s * 0.61 + x * 0.6 + c.rollPhase * 1.7)
    const bz = Math.cos(x * 2.7 + s * 0.11) * Math.sin(s * 0.61 + x * 0.6 + c.rollPhase * 1.7)
    const lump = bx * 0.55 + bz * 0.45
    rgb = rgb.map((v) => v * (1 + 0.03 * lump) + (lump < 0 ? T.shadow[0] * 0.012 * -lump : 0))
    // #6363 drift field: broad asymmetric wind drift. Symmetric modulation gets
    // eaten by sun clipping on bright piste (the snowfield read as a featureless
    // white void at chase distance), so troughs pull toward T.shadow — the
    // shadow side never clips — while crests only lift a hair. Two sine pairs
    // (≈84–134 m along the run, ≈63–113 m across) keep the drift coherent at
    // distance; amplitudes stay inside the #638 continuity budget.
    const dw = Math.sin(s * 0.075 + x * 0.8 + Math.sin(x * 0.13 - s * 0.02) * 1.6)
    const dw2 = Math.sin(s * 0.047 - x * 0.5)
    const drift = -0.12 * Math.max(0, -dw) ** 1.4 - 0.05 * Math.max(0, -dw2)
        + 0.035 * Math.max(0, dw) ** 1.2 + 0.015 * Math.max(0, dw2)
    // troughs pull toward shadow with its blue excess halved (dd above): dark
    // enough to survive the sun clip, and inside the open-face whiteness guard
    if (drift < 0) rgb = rgb.map((v, k) => v + ((k === 2 ? dd : T.shadow[k]) - v) * -drift)
    else rgb = rgb.map((v) => v * (1 + drift))

    // ---- snow vs rock ----
    const gx = (nat(s, x + 0.05) - nat(s, x - 0.05)) / 0.9
    // #665 two-tone walls: the disc sits on the +x-slope side of the view, so
    // faces whose height drops toward +x (the left wall) catch the light and
    // the far side of every cleft stays dark — the canyon reads as stone.
    const litFace = smooth01((-gx - 0.04) / 0.28)
    const slopeRock = smooth01((grad - 0.28) / 0.3)
    const cragRaw = smooth01((above - 2.4) / 5.5) * cragBands(s, x)
    let rawRock = Math.max(slopeRock, cragRaw)
    // snow settles on ledges: gentle ground inside the rock zone keeps snow
    let relax = 0.8 * smooth01((0.45 - grad) / 0.3)
    // high up (bench, ridge) the relief is rock even when locally gentle; snow
    // caps stay where the face is both low and flat
    relax *= 1 - 0.55 * smooth01((above - 2) / 6)
    // #844: authored outcrops run the shoulder out in a banded rock face —
    // wide slab bands (not speckle) with ledges still holding some snow, so
    // the stretch reads as exposed stone rather than one flat tint. Colour
    // only: terrainY and the physics are untouched.
    const oc = outcropAt(c, s)
    const ocBand = oc.side !== 0 && Math.sign(x) === oc.side ? oc.w * smooth01((a - 1.6) / 0.5) : 0
    if (ocBand > 0) {
        rawRock = Math.max(rawRock, ocBand * (0.62 + 0.38 * cragBands(s, x)))
        relax *= 1 - 0.9 * ocBand
    }
    // rock only exists beyond the piste proper
    let rockT = rawRock * (1 - relax) * smooth01((a - 1.5) / 0.45)
    // #665 snow caps band the jagged canyon rim: only the teeth that both
    // stand highest above the piste and bulge (convex laplacian) hold snow,
    // and only where the ground rounds off — a sheer cliff face stays bare
    // rock (#669 rule); the clefts between the crowns stay dark too.
    const capT = smooth01((above - 13) / 7) * (0.35 + 0.65 * crest)
        * (1 - smooth01((grad - 0.42) / 0.25))
    rockT *= 1 - 0.9 * capT
    if (a < 1.05) {
        // groomed trail down the natural line + piste edge stripe — a pressed
        // snow ribbon, so fresh carve grooves (#665) read as a darker, crisper
        // line on top of it
        const tc = Math.sin(s * 0.011) * 0.35 + Math.sin(s * 0.004 + 1.3) * 0.25
        // #8240: wider shoulder (0.55 → 0.8) so the ribbon reads at chase
        // distance without steepening the ramp past the continuity fence, and
        // the target is pressed snow — snowB darkened with its blue excess cut
        // (and never below red, so a dusk trough lane under the shoulder keeps
        // its b >= r pin) instead of the old near-white snowB wash.
        const track = smooth01(1 - Math.abs(x - tc) / 0.8)
        const pb = 0.78
        const packed = [T.snowB[0] * pb, T.snowB[1] * pb,
            Math.max(T.snowB[0], T.snowB[0] + 0.25 * (T.snowB[2] - T.snowB[0])) * pb]
        rgb = rgb.map((v, k) => v * (1 - track * TRACK_DARKEN) + packed[k] * track * TRACK_DARKEN)
        // #6363 feathered edge: the old 50/50 band at |x|≈0.92–1.06 left a hard
        // cyan decal at chase distance. A wide sin² ramp (|x| 0.86→1.35, peak
        // ≈0.55 at |x|≈1.10) still marks the piste but bleeds into the snow on
        // both sides — no hard line anywhere in the sweep. The ramp starts out
        // past the express-trough lanes so a dusk lane keeps its blue-packed
        // read (ssxterraincheck pins b ≥ r there).
        if (a > 0.86) {
            const u = Math.min(1, (a - 0.86) / 0.49)
            const edgeT = 0.55 * Math.sin(Math.PI * u) ** 2
            if (edgeT > 0) rgb = rgb.map((v, k) => v + (T.edge[k] - v) * edgeT)
        }
        rockT = Math.min(rockT, smooth01((grad - 0.5) / 0.4))
    }
    if (rockT > 0) {
        const band = (0.66 + 0.42 * bedding(y, s, x) + 0.26 * (fracture(s, x) - 0.5))
            * (0.85 + 0.28 * cragBands(s, x))
            * (0.74 + 0.46 * rockStrata(s, x))
        const rk = T.rock.map((v, k) => (v * (1 - slopeRock) + T.rock2[k] * slopeRock) * band * (0.72 + 0.56 * litFace))
        rgb = rgb.map((v, k) => v * (1 - rockT) + rk[k] * rockT)
    }
    if (capT > 0) rgb = rgb.map((v, k) => v * (1 - capT * 0.55) + T.capSnow[k] * capT * 0.55)
    // kicker lips catch the light, ramped so the wedge edge never draws a hard
    // shade line across the groomed piste (#889: longer faces put lips under
    // more sun angles; the old binary 1.18 pop was a hair over the continuity
    // guard's contrast budget). Sinks and troughs swallow it.
    const lift = featureLift(c, s, x)
    // #911: the crevasse interior reads as ice, not one flat dark ramp — the
    // vertical wall columns pull to the theme's ice blue, the floor goes cold
    // and dark with depth, and a bright crest line at the danger edge
    // (|x| = GAP_X) marks the hole mouth and the safe skirt beyond it in one
    // stroke. The sink is featureLift-carried, so painted and ridden stay one
    // surface (pinned by ssxterraincheck).
    let iceT = 0
    const gp = gapAt(c, s)
    if (gp) {
        const ax = Math.abs(x)
        const fall = 1 - smooth01((ax - 1.0) / 0.4)
        if (fall > 0.02) {
            const depthT = Math.min(1, Math.max(0, -lift) / GAP_DEPTH)
            const wallT = smooth01((ax - 1.0) / 0.12) * (1 - smooth01((ax - 1.32) / 0.1))
            const it = (CREVASSE.wallT * wallT + 0.12 * fall) * (0.7 + 0.3 * depthT)
            rgb = rgb.map((v, k) => v * (1 - it) + T.ice[k] * it)
            const df = CREVASSE.floorT * depthT * (1 - wallT)
            rgb = rgb.map((v, k) => v * (1 - df) + CREVASSE.deep[k] * df)
            iceT = Math.max(it, df)
        }
        const lipT = (1 - smooth01((ax - GAP_X) / CREVASSE.lipOut)) * smooth01((ax - 1.02) / CREVASSE.lipIn)
        if (lipT > 0.01) {
            rgb = rgb.map((v) => v * (1 + CREVASSE.lipBoost * lipT))
            iceT = Math.max(iceT, lipT)
        }
    }
    // #911: the express trough is invisible once you're in it — a packed-snow
    // albedo lane marks the fast line across the whole span, painted where
    // featureLift actually carries the sink. Per theme: a cool blue-packed
    // track by day, deep packed ice under moonlight (night snow is dark, so a
    // light lip colour would vanish — the lane must stay darker than the
    // surrounding snow in every theme).
    const chT = chuteAt(c, s, x)
    if (chT > 0.01) {
        const lane = 0.42 * chT
        rgb = rgb.map((v, k) => v * (1 - lane) + T.lane[k] * lane)
    }
    // #7846: halfpipe identity — a pipe span is a BUILT feature, not a snow
    // hump. The transitions get a waxed wall band (packed blue like a groomed
    // halfpipe wall, strongest mid-span where the lift actually carries) and
    // the wall crest gets a bright coping strip, so the launch lip reads as a
    // metal/ice edge before the rider reaches it. Painted on the same surface
    // featureLift carries (pinned by ssxterraincheck), same stroke as the
    // crevasse walls and the express lane above.
    for (const p of (c.pipes || [])) {
        const i = s / DS
        if (i < p.i0 - 1 || i > p.i1 + 1) continue
        const t = Math.max(0, Math.min(1, (i - p.i0) / (p.i1 - p.i0)))
        const wall = Math.max(0, Math.min(1, (a - 0.35) / 0.65))
        const fade = 1 - smooth01((a - 1.4) / 1.2)
        if (wall <= 0.04 || fade <= 0.04) continue
        const span = Math.sin(Math.PI * t)
        const waxT = 0.42 * wall * fade * (0.35 + 0.65 * span)
        rgb = rgb.map((v, k) => v * (1 - waxT) + T.pipeWall[k] * waxT)
        // coping: the strip where the wall crest is highest — top of the wall,
        // mid-span — the one line a halfpipe is drawn with in every photo. Kept
        // to a band (wall top, before the fade skirt) so it reads as an edge.
        const copeT = smooth01((wall - 0.75) / 0.25) * smooth01((fade - 0.55) / 0.4) * smooth01((span - 0.45) / 0.55)
        if (copeT > 0.02) rgb = rgb.map((v, k) => v * (1 - copeT) + T.pipeCope[k] * copeT)
    }
    if (lift > 0.3) rgb = rgb.map((v) => Math.min(255, v * (1 + 0.15 * smooth01((lift - 0.3) / 2))))
    else if (lift < -0.3) rgb = rgb.map((v) => v * (1 + Math.max(-0.62, lift * 0.055)))
    // #8815: the kicker-lip tell — the takeoff edge reads at chase distance.
    // The lift pop above is invisible on day snow (it clips to white) and faint
    // at night, so the approach face of every kicker gets a hard-edged stroke
    // in the #7846 pipe-coping language: same "edge = built launch feature"
    // grammar, painted on the wedge's own edge profile so the stroke sits on
    // the ramp it announces (crevasse launch lips are kickers too — #889 — and
    // get it free). Colour only: featureLift, terrainY and the sim never see
    // this (painted == ridden, ssxmountaincheck). The band is the five rows
    // BEFORE the crest with HARD edges (a feathered ramp measured only ~12
    // luma of along-run contrast at chase distance — the stroke must read as
    // one marked takeoff zone). The crest row itself is left to the lift pop
    // above: on day snow that clips to white, so the stroke reads as the dark
    // half of a bright-line-over-dark-fold edge pair — the #7846 coping
    // grammar at kicker scale. Two measured facts shape the stroke: the render
    // curve is FLAT over day-snow albedo (node 173 and node 250 both display
    // ≈200 luma on a pinned chase shot — a black-albedo control row displays
    // ≈126, so the curve opens only below ≈150), and the lateral falloff is a
    // linear fold of LIP_FEATHER, not the wedge's 0.4·w skirt, because the #638
    // fences sample x on a 0.2 grid and a tight skirt leaves them no margin at
    // day depth (LIP_TELL).
    for (const k of (c.kickers || [])) {
        const dLip = s / DS - k.lip
        if (dLip < -5 || dLip > -1) continue
        const dx = Math.abs(x - k.x)
        if (dx >= LIP_FEATHER) continue
        const edge = 1 - dx / LIP_FEATHER
        const tellT = LIP_TELL[c.theme] * edge
        if (tellT <= 0.01) continue
        // Targets, each measured to READ on its own snow (pinned chase shots):
        // day is a packed-shadow crease at node ≈110 — below the render curve's
        // flat top, blue-capped so the whiteness guard holds b-r under 40.
        // Night snow is dark (node ≈92), so the bright pipe coping reads as a
        // lit streak at 0.45. Dusk snow is BRIGHT (node ≈182) and the coping is
        // only ≈199 there — no mix of it can read — so dusk takes the same
        // packed-shadow grammar as day, in its own purple.
        let tc
        if (c.theme === 'day') tc = [100, 110, 133]
        else if (c.theme === 'night') tc = T.pipeCope
        else tc = T.shadow
        rgb = rgb.map((v, j) => v * (1 - tellT) + tc[j] * tellT)
    }
    return { rgb: rgb.map(clamp255), rockT, rawRock, relax, grad, crest, hollow, above, litFace, iceT }
}

// Smooth snow shading for one grid point (#638, textured by #669). The base
// stays analytic — hollows blue-dark, crests lit — and the #669 layer adds
// slope-based rock reveal, crag banding, wind cords and lumps on top.
export function snowColor(c, s, x) {
    return surfaceInfo(c, s, x).rgb
}

// ---- procedural surface detail (#669) -----------------------------------------
// A tiling albedo texture per theme (wind cords, crust cracks, grit) plus a
// sparkle-dot texture for the additive twinkle overlay. Both seamless: the
// motifs are drawn once and stamped 3×3 around the wrap edges. A tile spans
// SURF_TILE metres of slope.

export const SURF_TILE = 4
const HAS_DOM = typeof document !== 'undefined'
const lcg = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }

function seamless(w, h, draw) {
    const off = document.createElement('canvas')
    off.width = w; off.height = h
    const o = off.getContext('2d')
    draw(o)
    const cvs = document.createElement('canvas')
    cvs.width = w; cvs.height = h
    const ctx = cvs.getContext('2d')
    for (const dy of [-h, 0, h]) for (const dx of [-w, 0, w]) ctx.drawImage(off, dx, dy)
    return cvs
}

const detailCache = new Map()
export function detailTexture(theme) {
    if (!HAS_DOM) return null
    const key = `d|${theme}`
    if (!detailCache.has(key)) {
        const night = theme === 'night'
        const cvs = seamless(256, 256, (g) => {
            // #8240: near-white day base — the old #ebeff6 fill multiplied a
            // blue-grey cast into every snow pixel under the wind motifs.
            g.fillStyle = night ? '#c8cce8' : '#f7f9fc'
            g.fillRect(0, 0, 256, 256)
            // #9283 item 1: the field no longer wears contour rings. The old
            // motif was four full-width parallel sine cords per tile — at chase
            // distance they averaged into regular horizontal lines down the
            // snowfield, reading as contour map, not weather. The replacement
            // is irregular wind scour: soft mottle blotches (mid-scale tone so
            // a distant field is not a flat gradient) plus broken sastrugi
            // strokes at varied angles around one dominant wind bearing. Every
            // motif is stamp-drawn at the wrap offsets so the tile stays
            // seamless (seamless() alone cannot fix an edge-crossing stroke).
            const rnd = lcg(7717)
            const wrap = (px, py, fn) => {
                for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) fn(px + dx, py + dy)
            }
            // mottle blotches: big soft radial tones, dark and light alternating
            for (let i = 0; i < 7; i++) {
                const px = rnd() * 256, py = rnd() * 256
                const r = 46 + rnd() * 62
                const dark = i % 2 === 0
                const a = 0.05 + rnd() * 0.05
                wrap(px, py, (x, y) => {
                    const grad = g.createRadialGradient(x, y, r * 0.15, x, y, r)
                    grad.addColorStop(0, dark ? `rgba(120,134,168,${a})` : `rgba(255,255,255,${a * 1.5})`)
                    grad.addColorStop(1, 'rgba(255,255,255,0)')
                    g.fillStyle = grad
                    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
                })
            }
            // sastrugi: broken wind ridges. One dominant bearing (~1.1 rad off
            // the fall line) with per-stroke jitter; each ridge is 2-3 short
            // segments with gaps, a dark trough and a lit crest offset upwind.
            const wind = 1.1
            for (let i = 0; i < 16; i++) {
                const px = rnd() * 256, py = rnd() * 256
                const ang = wind + (rnd() - 0.5) * 1.1
                const len = 16 + rnd() * 30
                const segs = 2 + Math.floor(rnd() * 2)
                for (let sg = 0; sg < segs; sg++) {
                    const x0 = px + Math.cos(ang) * sg * (len / segs) * 1.35
                    const y0 = py + Math.sin(ang) * sg * (len / segs) * 1.35
                    const sl = (len / segs) * (0.6 + rnd() * 0.4)
                    const bend = (rnd() - 0.5) * 0.7
                    wrap(x0, y0, (x, y) => {
                        for (const [style, lift, w] of [
                            [night ? 'rgba(10,14,44,0.20)' : 'rgba(96,108,140,0.20)', 0, 3.4],
                            [night ? 'rgba(190,200,240,0.26)' : 'rgba(255,255,255,0.26)', -2.2, 1.6],
                        ]) {
                            g.strokeStyle = style
                            g.lineWidth = w
                            g.beginPath()
                            g.moveTo(x + Math.cos(ang) * lift, y + Math.sin(ang) * lift)
                            g.quadraticCurveTo(
                                x + Math.cos(ang + bend) * sl * 0.5, y + Math.sin(ang + bend) * sl * 0.5 + lift,
                                x + Math.cos(ang) * sl, y + Math.sin(ang) * sl + lift,
                            )
                            g.stroke()
                        }
                    })
                }
            }
            // crust: a few branching crack lines
            g.strokeStyle = night ? 'rgba(14,18,52,0.42)' : 'rgba(96,104,126,0.26)'
            g.lineWidth = 1.1
            for (let k = 0; k < 3; k++) {
                let px = rnd() * 256, py = rnd() * 256
                let dir = rnd() * Math.PI * 2
                g.beginPath(); g.moveTo(px, py)
                const steps = 3 + Math.floor(rnd() * 4)
                for (let i = 0; i < steps; i++) {
                    dir += (rnd() < 0.5 ? -1 : 1) * (0.9 + rnd() * 0.9)
                    px += Math.cos(dir) * (4 + rnd() * 6)
                    py += Math.sin(dir) * (4 + rnd() * 6)
                    g.lineTo(px, py)
                }
                g.stroke()
            }
            // grit + firn speckle
            for (let i = 0; i < 420; i++) {
                g.fillStyle = rnd() < 0.5 ? 'rgba(140,148,176,0.20)' : 'rgba(255,255,255,0.26)'
                g.fillRect(rnd() * 256, rnd() * 256, 1, 1)
            }
        })
        const tex = new THREE.CanvasTexture(cvs)
        tex.colorSpace = THREE.SRGBColorSpace
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping
        detailCache.set(key, tex)
    }
    return detailCache.get(key)
}

const sparkleCache = new Map()
// #685: the original's glitter twinkles per facet, not as one global pulse.
// Two additive layers with independent dot fields (seeds) and decorrelated
// pulse rates approximate per-dot phase: a dot lit in one layer is usually
// mid-fade in the other, so no two sparkles blink together.
export const SPARKLE_PULSE = [
    { seed: 9901, base: 0.5, amp: 0.32, rate: 0.11, slow: 0.14, slowRate: 0.037, phase: 0 },
    { seed: 5273, base: 0.42, amp: 0.24, rate: 0.071, slow: 0.18, slowRate: 0.053, phase: 2.1 },
]
export function sparkleTexture(theme, layer = 0) {
    if (!HAS_DOM) return null
    const P = SPARKLE_PULSE[layer] || SPARKLE_PULSE[0]
    const key = `s|${theme}|${layer}`
    if (!sparkleCache.has(key)) {
        const night = theme === 'night'
        const cvs = seamless(128, 128, (g) => {
            g.clearRect(0, 0, 128, 128)
            const rnd = lcg(P.seed)
            const n = layer ? (night ? 10 : 16) : night ? 18 : 32
            for (let i = 0; i < n; i++) {
                const px = rnd() * 128, py = rnd() * 128
                const r = (layer ? 0.7 : 0.5) + rnd() * (layer ? 1.5 : 0.9)
                const grad = g.createRadialGradient(px, py, 0.05, px, py, r * 1.7)
                grad.addColorStop(0, `rgba(255,255,255,${night ? 0.55 : 0.9})`)
                grad.addColorStop(0.45, 'rgba(255,255,255,0.35)')
                grad.addColorStop(1, 'rgba(255,255,255,0)')
                g.fillStyle = grad
                g.beginPath(); g.arc(px, py, r * 1.7, 0, Math.PI * 2); g.fill()
            }
        })
        const tex = new THREE.CanvasTexture(cvs)
        tex.colorSpace = THREE.SRGBColorSpace
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping
        sparkleCache.set(key, tex)
    }
    return sparkleCache.get(key)
}

export function buildTerrain(course) {
    const rows = []
    for (let i = ROW_BACK; i < course.N; i += 1) rows.push(i * 4)
    const pos = new Float32Array(rows.length * COLS.length * 3)
    const col = new Float32Array(rows.length * COLS.length * 3)
    const uv = new Float32Array(rows.length * COLS.length * 2)
    const idx = []
    rows.forEach((s, ri) => {
        COLS.forEach((x, ci) => {
            const p = slopePos(course, s, x)
            const o = (ri * COLS.length + ci) * 3
            pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z
            const rgb = snowColor(course, s, x)
            col[o] = rgb[0] / 255; col[o + 1] = rgb[1] / 255; col[o + 2] = rgb[2] / 255
            const u = (ri * COLS.length + ci) * 2
            uv[u] = (x * 9) / SURF_TILE
            uv[u + 1] = s / SURF_TILE
        })
    })
    for (let ri = 0; ri < rows.length - 1; ri++) {
        for (let ci = 0; ci < COLS.length - 1; ci++) {
            const a = ri * COLS.length + ci
            const b = a + 1
            const c2 = a + COLS.length
            const d = c2 + 1
            idx.push(a, b, c2, b, d, c2)
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
        vertexColors: true, emissive: 0x1c222c, map: detailTexture(course.theme),
    }))
}

// Twinkle overlay: same grid, additive blend, per-vertex mask that only lets
// the sparkle dots through on flat, sunlit, snowy ground — never on rock or
// steep faces. Shares the terrain geometry (userData.keepGeo guards disposal).
export function sparkleMask(c, s, x, layer = 0) {
    const { rockT, grad, crest, iceT } = surfaceInfo(c, s, x)
    const flat = 1 - smooth01(grad / 0.3)
    const rockKill = 1 - smooth01((rockT - 0.08) / 0.3)
    const iceKill = 1 - Math.min(1, iceT * 2.5)
    const cell = hash(Math.floor(s / 1.7) * 17.3 + Math.floor(x * 2.3) * 5.7 + 9.2 + layer * 13.7)
    // #9337: the binary patch gate minifies at chase distance into rows of
    // white ticks across the piste — worst at dusk, where additive white on
    // bright pink snow reads as glyph noise against the look page's "the
    // slope is the brightest thing on screen". A wider ramp blends
    // neighbouring cells into soft glitter patches instead of hard dashes;
    // the lower dusk coeff sinks what is left under the snow's own light.
    // Day and night keep their gates untouched (#6911 glitter floor,
    // #8928 distance mask).
    const dusk = c.theme === 'dusk'
    const patch = smooth01((cell - (dusk ? 0.4 : 0.55)) / (dusk ? 0.55 : 0.3))
    const theme = c.theme === 'night' ? 0.5 : dusk ? 0.55 : 1
    const damp = layer ? 0.7 : 1
    // #6911: the glitter gate — flat sunlit snow keeps a real glitter floor
    // (the old 0.35 gate left open faces matte; SSX's snow sparkles in the sun)
    return (1 - rockT) * rockKill * flat * iceKill * (0.55 + 0.45 * crest) * patch * theme * damp
}

export function buildSparkles(course, geo, layer = 0) {
    const rows = []
    for (let i = ROW_BACK; i < course.N; i += 1) rows.push(i * 4)
    const col = new Float32Array(rows.length * COLS.length * 3)
    rows.forEach((s, ri) => {
        COLS.forEach((x, ci) => {
            const m = sparkleMask(course, s, x, layer)
            const o = (ri * COLS.length + ci) * 3
            col[o] = m; col[o + 1] = m; col[o + 2] = Math.min(1, m * 1.15)
        })
    })
    const sg = new THREE.BufferGeometry()
    sg.setAttribute('position', geo.getAttribute('position'))
    // #6911: the dot field tiles every 4 m at ~1 px dots — subpixel at chase
    // distance, so the glitter never read. Rescale the sparkle uv to a ~16 m
    // tile (dots ~0.1–0.4 m) so sunlit snow actually sparkles; the terrain's
    // own uv (detail map) is untouched.
    const uv0 = geo.getAttribute('uv')
    const uvS = new Float32Array(uv0.array.length)
    for (let i = 0; i < uv0.array.length; i++) uvS[i] = uv0.array[i] * 0.25
    sg.setAttribute('uv', new THREE.BufferAttribute(uvS, 2))
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3))
    sg.setIndex(geo.getIndex())
    const P = SPARKLE_PULSE[layer] || SPARKLE_PULSE[0]
    const mat = new THREE.MeshBasicMaterial({
        vertexColors: true, map: sparkleTexture(course.theme, layer), transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: P.base,
        polygonOffset: true, polygonOffsetFactor: -3 - layer, polygonOffsetUnits: -3 - layer,
    })
    // #8928: distance-tightened mask. Three's fog mixes a fogged fragment's
    // rgb toward the fog tint but never touches alpha — with additive
    // blending the rows beyond the glitter range kept adding light and
    // minified into white ticks at chase distance (worst at dusk, whose fog
    // is the brightest). Fade the sparkle's own alpha as fog takes the
    // fragment, so the glitter dies out with the haze instead of through it.
    mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
            '#include <fog_fragment>',
            `#include <fog_fragment>
#ifdef USE_FOG
	gl_FragColor.a *= 1.0 - smoothstep(0.3, 0.9, fogFactor);
#endif`,
        )
    }
    const mesh = new THREE.Mesh(sg, mat)
    mesh.userData.keepGeo = 1
    mesh.userData.layer = layer
    mesh.frustumCulled = false
    return mesh
}


export function buildRails(course) {
    const g = new THREE.Group()
    const glow = course.theme === 'night' ? 0xff40c0 : course.theme === 'dusk' ? 0xffa040 : 0x60d0ff
    const mat = new THREE.MeshBasicMaterial({ color: glow })
    const postMat = new THREE.MeshLambertMaterial({ color: 0x394048 })
    for (const rl of course.rails) {
        for (let i = rl.i0; i <= rl.i1; i++) {
            const p0 = slopePos(course, i * 4, rl.x)
            const p1 = slopePos(course, i * 4 + 4, rl.x)
            const mid = new THREE.Vector3((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 + 0.55, (p0.z + p1.z) / 2)
            const len = mid.distanceTo(new THREE.Vector3(p0.x, p0.y + 0.55, p0.z))
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len + 0.4), mat)
            bar.position.copy(mid)
            bar.lookAt(p1.x, p1.y + 0.55, p1.z)
            g.add(bar)
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), postMat)
            post.position.set(p0.x, p0.y + 0.3, p0.z)
            g.add(post)
        }
    }
    return g
}

// #8544: the house crystals of the dusk basin — Showoff's multiplier layer.
// Faceted gems in the renderer's projection language: a spinning diamond
// with a soft halo in the tier colour, spent = gone (index.jsx shatters the
// shards and animateCrystals collapses the holder once the sim marks it
// spent). The tiers are the basin's own risk ladder — ice-cyan low over the
// small kickers, dusk-violet over the mid ones, house-gold high over the
// monster and the crevasse throat — and the tone is the brush chime's root,
// a major step up per tier. MeshBasic, not Lambert: a crystal is light, and
// at dusk the pink snow must not swallow it.
export const CRYSTAL_TIERS = {
    2: { color: 0x9beeff, css: '#9beeff', glow: '155,238,255', tone: 1046 },
    3: { color: 0xc79bff, css: '#c79bff', glow: '199,155,255', tone: 1318 },
    5: { color: 0xffd24a, css: '#ffd24a', glow: '255,210,74', tone: 1568 },
}

export function buildCrystals(course) {
    const g = new THREE.Group()
    const gems = []
    for (const cy of course.crystals) {
        const tier = CRYSTAL_TIERS[cy.mult] || CRYSTAL_TIERS[2]
        const p = slopePos(course, cy.s, cy.x)
        const holder = new THREE.Group()
        holder.position.set(p.x, p.y + cy.h, p.z)
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: tier.color }))
        gem.scale.set(1, 1.6, 1)   // the stretched diamond, not a ball
        holder.add(gem)
        // the halo is a canvas texture — browser only; the node gates read
        // the gems themselves (ssxcheck runs buildCrystals headless)
        if (typeof document !== 'undefined') {
            // #8607: at race distance an additive halo on lit snow adds light
            // to light and reads as nothing — the chain looked like the
            // sparkle field until the rider stood on the gem. The outer halo
            // now blends NORMAL so the tier hue tints the snow behind it
            // (colour contrast survives a bright backdrop), and a small
            // additive core keeps the close-range "a crystal is light" punch.
            const halo = new THREE.Sprite(new THREE.SpriteMaterial({
                map: makeSprite(tier.glow), transparent: true, opacity: 0.7,
                depthWrite: false, blending: THREE.NormalBlending,
            }))
            halo.scale.setScalar(2.4 + cy.mult * 0.35)
            holder.add(halo)
            holder.userData.halo = halo
            const core = new THREE.Sprite(new THREE.SpriteMaterial({
                map: makeSprite(tier.glow), transparent: true, opacity: 0.9,
                depthWrite: false, blending: THREE.AdditiveBlending,
            }))
            core.scale.setScalar(1.1 + cy.mult * 0.12)
            holder.add(core)
            holder.userData.core = core
        }
        holder.userData.gem = gem
        holder.userData.cy = cy
        g.add(holder)
        gems.push({ cy, holder, gem, baseY: p.y + cy.h, phase: hash(cy.s * 0.7) * Math.PI * 2, pop: -1 })
    }
    g.userData.gems = gems
    return g
}

// #8544: the gems' whole life is a pure function of the tick — spin, bob,
// and the spent pop (a flare that collapses over a dozen frames, then the
// holder is gone; index.jsx's shards carry the colour outward). No state of
// its own beyond the pop timer, so a restore replays the same poses.
export function animateCrystals(gems, tick) {
    for (const gm of gems) {
        if (gm.cy.spent && gm.pop < 0) gm.pop = 0
        if (gm.pop >= 0) {
            gm.pop += 1
            const k = Math.min(1, gm.pop / 12)
            gm.holder.scale.setScalar(Math.max(0, 1 + k * 0.6 - k * k * 1.6))
            const halo = gm.holder.userData.halo
            if (halo) halo.material.opacity = Math.max(0, 0.7 + k * 0.45 - k * k * 1.15)
            const core = gm.holder.userData.core
            if (core) core.material.opacity = Math.max(0, 0.9 - k * 1.5)
            if (k >= 1) gm.holder.visible = false
            continue
        }
        gm.gem.rotation.y = tick * 0.05 + gm.phase
        gm.gem.rotation.z = Math.sin(tick * 0.02 + gm.phase) * 0.12
        gm.holder.position.y = gm.baseY + Math.sin(tick * 0.03 + gm.phase) * 0.2
    }
}

// #975: the placeholder vocabulary — plan ids that get a primitive until their
// shelf GLB lands. Everything else (flags, fences, stands) exists only as a
// shelf model or not at all.
export const PLACEHOLDER_IDS = ['tree_pine', 'tree_pine_snow', 'tree_pine_tall', 'tree_oak', 'rock', 'rock_snow', 'rock_angular', 'boulder', 'boulder_snow']
const isPhTree = (id) => id.startsWith('tree')
const isPhRock = (id) => id.startsWith('rock') || id.startsWith('boulder')

export function buildScenery(course) {
    const g = new THREE.Group()
    const treeMat = course.theme === 'night'
        ? new THREE.MeshLambertMaterial({ color: 0x1c2a44 })
        : new THREE.MeshLambertMaterial({ color: 0x2c6a3a })
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a3d24 })
    const rockMat = new THREE.MeshLambertMaterial({ color: course.theme === 'night' ? 0x2c3054 : 0x8a8f9c })
    // #975: placeholders derive from sceneryPlan(), not a parallel loop — same
    // ids, positions, scales and rot as the shelf models that will replace them,
    // tagged `ph` with the plan index so attachShelf() can swap 1:1 and keep
    // exactly the entries whose model failed to load. The day glade is plan
    // entries now too, so it survives the swap instead of being deleted by it.
    const ph = (m, k) => { m.userData.ph = k; return m }
    const plan = sceneryPlan(course)
    for (let k = 0; k < plan.length; k++) {
        const e = plan[k]
        const tree = isPhTree(e.id)
        if (!tree && !isPhRock(e.id)) continue
        const p = slopePos(course, e.s, e.x)
        const tint = e.tint == null ? 1 : e.tint
        if (tree) {
            const bark = tint < 1 ? new THREE.MeshLambertMaterial({ color: trunkMat.color.clone().multiplyScalar(tint) }) : trunkMat
            const leaf = tint < 1 ? new THREE.MeshLambertMaterial({ color: treeMat.color.clone().multiplyScalar(tint) }) : treeMat
            const trunk = ph(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 6), bark), k)
            trunk.position.set(p.x, p.y + 0.6 * e.scale, p.z)
            trunk.scale.setScalar(e.scale)
            const canopy = ph(new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.4, 7), leaf), k)
            canopy.position.set(p.x, p.y + 2.6 * e.scale, p.z)
            canopy.scale.setScalar(e.scale)
            canopy.rotation.y = e.rot
            g.add(trunk, canopy)
        } else {
            const stone = tint < 1 ? new THREE.MeshLambertMaterial({ color: rockMat.color.clone().multiplyScalar(tint) }) : rockMat
            const rock = ph(new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), stone), k)
            rock.position.set(p.x, p.y + 0.45 * e.scale, p.z)
            rock.scale.setScalar(e.scale)
            rock.rotation.y = e.rot
            g.add(rock)
        }
    }
    if (course.theme === 'night') {
        const neon = [0xff3ca0, 0x3ce0ff, 0xffe03c, 0x8aff5e]
        const bMat = neon.map((c) => new THREE.MeshBasicMaterial({ color: c }))
        for (let i = 4; i < course.N - 2; i += 7) {
            const side = (i % 14 === 4) ? 1 : -1
            const p = slopePos(course, i * 4, side * 2.5)
            const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), new THREE.MeshLambertMaterial({ color: 0x20243c }))
            pole.position.set(p.x, p.y + 1.6, p.z)
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), bMat[(i / 7 | 0) % 4])
            bulb.position.set(p.x, p.y + 3.3, p.z)
            g.add(pole, bulb)
            if (i % 21 === 4) {
                const bp = slopePos(course, i * 4, side * (3.6 + hash(i) * 1.4))
                const bld = new THREE.Mesh(new THREE.BoxGeometry(3 + hash(i * 3) * 3, 8 + hash(i * 5) * 14, 3), new THREE.MeshLambertMaterial({ color: 0x161a38 }))
                bld.position.set(bp.x, bp.y + 7, bp.z)
                bld.rotation.y = -bp.th
                g.add(bld)
                const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.2), bMat[(i / 21 | 0) % 4])
                sign.position.set(bp.x, bp.y + 12 + hash(i * 7) * 6, bp.z)
                sign.rotation.y = -bp.th
                g.add(sign)
            }
        }
    }
    return g
}

// #685: skyline shards on the high rock rim (visual only — no physics, the
// sim collides with obstacles, never with the ribbon).
export function buildRimJags(course) {
    const g = new THREE.Group()
    const T = THEMES[course.theme]
    const hex = (arr) => (arr[0] << 16) | (arr[1] << 8) | arr[2]
    const mat = new THREE.MeshLambertMaterial({ color: hex(T.rock) })
    const capMat = new THREE.MeshLambertMaterial({ color: hex(T.capSnow) })
    for (const jg of rimJagPlan(course)) {
        const p = slopePos(course, jg.s, jg.x)
        const m = new THREE.Mesh(new THREE.ConeGeometry(jg.w * 0.5, jg.h, 4), mat)
        m.position.set(p.x, p.y + jg.h * 0.34, p.z)
        m.rotation.set(hash(jg.s * 0.13) * 0.5 - 0.25, jg.rot, hash(jg.x * 3.1) * 0.5 - 0.25)
        g.add(m)
        if (jg.h > 1.6) {
            const cap = new THREE.Mesh(new THREE.ConeGeometry(jg.w * 0.22, jg.h * 0.34, 4), capMat)
            cap.position.y = jg.h * 0.33
            m.add(cap)
        }
    }
    return g
}

// #10311 scout round 17: the crevasse mouth is geometrically silent from the
// chase camera — the near rim occludes the ice walls, the crest line lives
// inside the sink, and the far rim never breaks the skyline, so at race speed
// the first honest cue is the last one and the sim's answer to a misread is
// the gap bail. A line of five ice wands across the approach, 16 m before
// every mouth, puts the void's width on the snow while the ground is still
// continuous. Pure data + builder on the #685 pattern: visual only, no
// physics, nothing standing in the hole (#889).
export function gapCuePlan(course) {
    const out = []
    for (const gp of course.gaps) {
        const s = gp.s0 - 16
        if (s < 40) continue
        for (const x of [-0.92, -0.46, 0, 0.46, 0.92]) out.push({ s, x, h: 1.6 })
    }
    return out
}

export function buildGapCues(course) {
    const g = new THREE.Group()
    const D = CREVASSE.deep
    const bodyMat = new THREE.MeshLambertMaterial({ color: (D[0] << 16) | (D[1] << 8) | D[2] })
    const tipMat = new THREE.MeshBasicMaterial({ color: 0x7cc8ff })
    for (const cue of gapCuePlan(course)) {
        const p = slopePos(course, cue.s, cue.x)
        const pole = new THREE.Mesh(new THREE.ConeGeometry(0.16, cue.h, 5), bodyMat)
        pole.position.set(p.x, p.y + cue.h / 2 - 0.15, p.z)
        g.add(pole)
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 5), tipMat)
        tip.position.y = cue.h / 2 + 0.18
        pole.add(tip)
    }
    return g
}

// #10328 (round-17 carry): the packed-snow lane (#911) is the fast line, but
// at speed it reads as texture, not destination — the albedo only tells you
// you're in the trough once you're already committed. A pair of signal gates
// 14 m before every chute mouth puts the entry on the snow while the ground
// is still readable, the same move the crevasse wand line (#10318) makes for
// the void. Pure data + builder on the #685 pattern: visual only, no physics,
// poles stand OUTSIDE the lane so nothing stands on the fast line, and no
// pole lands in a crevasse span (#889 — a mouth that opens right after a gap
// gets no gate; the gap's own wand line is its cue).
export const CHUTE_CUE = { ahead: 14, h: 2.2, off: 0.45, tip: 0xffc84a }

export function chuteCuePlan(course) {
    const out = []
    for (const ch of course.chutes) {
        const s = ch.i0 * DS - CHUTE_CUE.ahead
        if (s < 40) continue
        if (course.gaps.some((gp) => s > gp.s0 - 2 && s < gp.s1 + 2)) continue
        for (const side of [-1, 1]) {
            out.push({ s, x: ch.x + side * (ch.w + CHUTE_CUE.off), h: CHUTE_CUE.h, w: ch.w })
        }
    }
    return out
}

export function buildChuteCues(course) {
    const g = new THREE.Group()
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x2a3550 })
    const tipMat = new THREE.MeshBasicMaterial({ color: CHUTE_CUE.tip })
    for (const cue of chuteCuePlan(course)) {
        const p = slopePos(course, cue.s, cue.x)
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, cue.h, 6), bodyMat)
        pole.position.set(p.x, p.y + cue.h / 2 - 0.1, p.z)
        g.add(pole)
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), tipMat)
        tip.position.y = cue.h / 2 + 0.1
        pole.add(tip)
    }
    return g
}

// #10328 item-1 re-grade (scout round 18, centered drive): the gate pair frames
// the mouth at 14 m, but 14 m is 0.47 s at race pace — under the ~1 s a lane
// change takes — and the 0.14 m amber tips read as scenery-lamp dots at 30–45 m.
// A line of four snow darts on the lane centreline, 34→16 m before every mouth,
// puts the fast line on the snow a second earlier: ground paint cannot be
// mistaken for a post lamp, cannot be banked out of view, and answers #911's
// "reads as texture, not destination" by painting the destination itself. Pure
// data + builder on the #685 pattern: visual only, no physics, and the #10341
// skip laws are the gates' — nothing before s=40, nothing inside a crevasse
// span ±2 (the gap's own wand line owns that air).
// The proof shots graded two failures of a first cut: amber ink vanishes on the
// bright dusk/day snow (same lesson #7846 teaches the rails), and a dart lying
// flat on the snow is an edge-on sliver at the chase camera's grazing angle.
// So the ink is theme-aware (night keeps the gate amber; the pale themes wear
// deep rust) and the dart tilts ~35° off the snow, face toward the camera,
// base still planted on the lane.
export const CHUTE_LINE = { ahead: 34, step: 6, count: 4, len: 2.2, wid: 1.3, tilt: 0.6 }

export function chuteLineInk(theme) {
    return theme === 'night' ? 0xffc84a : 0x8a2a10
}

export function chuteLinePlan(course) {
    const out = []
    for (const ch of course.chutes) {
        const mouth = ch.i0 * DS
        for (let k = 0; k < CHUTE_LINE.count; k++) {
            const s = mouth - CHUTE_LINE.ahead + k * CHUTE_LINE.step
            if (s < 40) continue
            if (course.gaps.some((gp) => s > gp.s0 - 2 && s < gp.s1 + 2)) continue
            out.push({ s, x: ch.x, k })
        }
    }
    return out
}

export function buildChuteLines(course) {
    const g = new THREE.Group()
    const mat = new THREE.MeshBasicMaterial({
        color: chuteLineInk(course.theme), transparent: true, opacity: 0.95, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false,
    })
    const { len: L, wid: W, tilt } = CHUTE_LINE
    for (const cue of chuteLinePlan(course)) {
        // a dart planted on the snow and tilted up-slope-facing: shoulders back,
        // tail notched forward so the eye reads an arrow pointing down-slope,
        // and the lean turns its face to the chase camera instead of edge-on
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.Float32BufferAttribute([
            0, 0, L / 2, -W / 2, 0, -L / 2, 0, 0, -L / 2 + L * 0.45,
            0, 0, L / 2, 0, 0, -L / 2 + L * 0.45, W / 2, 0, -L / 2,
        ], 3))
        const p = slopePos(course, cue.s, cue.x)
        const q = slopePos(course, cue.s + 1, cue.x)
        const tri = new THREE.Mesh(geo, mat)
        tri.position.set(p.x, p.y + 0.06, p.z)
        tri.rotation.order = 'YXZ'
        tri.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) // follow the lane's azimuth
        tri.rotation.x = -tilt // lean the face toward the camera
        g.add(tri)
    }
    return g
}

// Peaks-ring parameters, pure data so the harness can grade the silhouette
// without a DOM (#665): varied cone counts, squashed footprints, some peaks
// bare rock and some snow-capped, tips always below the cone height.
export function peaksRing() {
    const ring = []
    for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + hash(i * 1.7) * 0.35
        const dist = 420 + hash(i * 3.1) * 300
        const h = 150 + hash(i * 7.3) * 170
        const rad = 70 + hash(i * 11.7) * 90
        // tips 30..170 m above the sky origin (which tracks the camera), so
        // peaks always break the horizon around the rider
        const tip = 30 + hash(i * 13.3) * 140
        ring.push({
            ang, dist, h, rad, tip,
            segs: 3 + (i % 3) + (hash(i * 23.7) < 0.25 ? 3 : 0),
            sx: 0.78 + hash(i * 29.3) * 0.55,
            sz: 0.72 + hash(i * 31.1) * 0.5,
            cap: hash(i * 17.9) < 0.72,
            lit: hash(i * 37.7) < 0.4,
        })
    }
    return ring
}

// #3900: aerial haze — the far end of the range sinks toward the fog tint,
// the classic depth cue that separates near ridges from background mass.
// Pure data so the harness can grade the fall-off without a DOM.
export function aerialHaze(dist) {
    return 0.52 * smooth01((dist - 420) / 300)
}

// #6916 gap 2: aerial perspective reads in LAYERS, not one continuous wash —
// the continuous haze snaps into three ridge bands so the horizon range
// separates into distinct silhouette tiers (near ridges rockier, far mass
// paler). A third of each band's slope survives inside the tier, so peaks
// sharing a band still differ a hair; the step at each band edge is what
// makes the ranges read as ranges. Pure data: ssxmountaincheck grades it.
export function hazeTier(h) {
    const band = 0.52 / 3
    const t = Math.min(2, Math.floor(h / band))
    return t * band + (h - t * band) * 0.35
}

// #3900: far-peak skin as pure luma (0..1) over (u around, v up): brighter at
// the summit with a noise-jittered snowline, coarse strata steps across the
// rock body below it. Rendered into one shared canvas by buildSky.
export function peakSkinLuma(u, v) {
    const base = 0.585 + 0.30 * v
    const line = 0.60 + 0.12 * Math.sin(u * Math.PI * 6 + 1.3) + 0.05 * Math.sin(u * Math.PI * 14 + 0.5)
    const snow = smooth01((v - line) / 0.10) * 0.36
    const strata = 0.095 * Math.sin(v * 41 + u * Math.PI * 2 * 3 + hash(Math.floor(v * 14) * 7.7 + Math.floor(u * 16) * 3.1) * 2.2)
    return Math.min(1, base + snow + strata)
}

// #8240 gap 2: at race distance the far range read as flat grey pyramids —
// facet normals gave a whisper of light and one tone swallowed the range.
// Give every body a sun-facing / far-side two-tone: peakTone is a pure cosine
// field locked per-peak to the scene sun's azimuth, a sharp terminator with a
// small wobble so the boundary never rings true around the cone. PEAK_SUN_AZ
// mirrors index.jsx's directional light (rider + (-80, 160, 60)) so the
// texture's lit meridian and the light's lit facet agree.
export const PEAK_SUN_AZ = Math.atan2(-80, 60)

// Multiplied into the skin luma per channel: the lit flank runs warm and
// bright, the far flank cool and deep. Pure data — ssxmountaincheck pins it.
export const PEAK_TINT = { lit: [1.12, 1.04, 0.9], shadow: [0.76, 0.84, 1.05] }

// 1 on the sun-facing meridian, 0 on the far side; u wraps the cone, phase
// locks the lit meridian to the sun azimuth (buildSky derives it per peak).
export function peakTone(u, phase) {
    const c = Math.cos((u + phase) * Math.PI * 2)
    const wobble = 0.035 * Math.sin(u * Math.PI * 10 + 1.7) + 0.018 * Math.sin(u * Math.PI * 26 + 0.4)
    return smooth01((c * 0.5 + 0.5 - 0.42) / 0.3 + wobble)
}

// ---- wind + crowd life (#791 slice 11) --------------------------------------
// The original's course flags snapped in the breeze and the grandstands at
// the line were a shimmer of spectators. All of it is pure functions of
// (tick, position, seed) — no sim state, no Math.random — so ssxcheck pins
// the field in Node and every client agrees, tick for tick.

export const WIND = {
    base: 0.55, gustK: 0.32, rippleK: 0.13,
    tSlow: 0.011, tFast: 0.043, sK: 0.019,
}

// breeze strength 0..1 at sim-tick t on slope position s (metres): a slow
// gust travelling down the face plus a faster ripple, clamped to the band.
export function windAt(tick, s) {
    const gust = Math.sin(tick * WIND.tSlow + s * WIND.sK)
    const ripple = Math.sin(tick * WIND.tFast + s * WIND.sK * 2.7)
    return Math.max(0, Math.min(1, WIND.base + WIND.gustK * gust + WIND.rippleK * ripple))
}

// how one flag reads the wind: `lean` bends the pole (rad), `stretch` snaps
// the banner out along the breeze (x multiplier). phase staggers neighbouring
// flags so the line never claps in unison.
export function flagSway(tick, phase, s) {
    const w = windAt(tick, s)
    const lean = w * (0.10 * Math.sin(tick * 0.13 + phase) + 0.05 * Math.sin(tick * 0.31 + phase * 2.3))
    const stretch = 1 + w * 0.10 * Math.sin(tick * 0.27 + phase * 1.7)
    return { w, lean, stretch }
}

const CROWD_COLORS = [0xe8503c, 0x3c8fe8, 0xf0c040, 0x50c878, 0xb060d0, 0xf08030, 0xf2f2f5, 0x30b0a0]
export const CROWD = { hop: 0.16, rateLo: 0.16, rateHi: 0.28 }

// voxel spectators for one grandstand clone: three rows on the concrete tiers
// (tier tops y = 0.8 + row, z walking back), seeded so two stands differ and
// a replay hops identically. A seat stays empty sometimes — crowds aren't
// grids. Blocks stand 0.22 m so the top row clears the roof (bottom 3.07).
export function crowdPlan(seed = 0) {
    const out = []
    for (let row = 0; row < 3; row++) {
        const n = 7 - row
        const y = 0.91 + row
        const z = 0.62 - row * 0.85
        for (let i = 0; i < n; i++) {
            const k = seed * 131 + row * 17 + i
            if (hash(k) < 0.12) continue
            out.push({
                x: n > 1 ? -2.4 + (i + (row % 2 ? 0.5 : 0)) * (4.8 / (n - 1)) : 0,
                y, z,
                c: CROWD_COLORS[Math.floor(hash(k * 3.7) * CROWD_COLORS.length)],
                rate: CROWD.rateLo + hash(k * 5.3) * (CROWD.rateHi - CROWD.rateLo),
                ph: hash(k * 7.1) * Math.PI * 2,
                amp: 0.6 + hash(k * 9.7) * 0.4,
            })
        }
    }
    return out
}

// how far one spectator hops for the frame. hype (0..1) is the grandstand's
// excitement at the player's distance: far up the face the seats stay still,
// as the line comes into view the crowd bounces.
export function crowdHop(tick, b, hype = 1) {
    return hype * b.amp * CROWD.hop * Math.abs(Math.sin(tick * b.rate + b.ph))
}

// finish-side excitement: full inside ~60 m of the stands, zero past ~280 m,
// smooth between — and symmetric, so the crowd keeps roaring as you ride out.
export function crowdHype(s, standS) {
    const d = Math.abs(s - standS)
    const u = (280 - d) / 220
    const c = Math.max(0, Math.min(1, u))
    return c * c * (3 - 2 * c)
}

// drive every tagged prop in a decor group for this tick. Returns the number
// of nodes touched (0 when the shelf never attached — the look degrades whole,
// exactly like the other shelf props).
export function animateDecor(group, tick, hype = 1) {
    const anim = group && group.userData && group.userData.anim
    if (!anim) return 0
    let n = 0
    for (const f of anim.flags) {
        const sw = flagSway(tick, f.phase, f.s)
        f.m.rotation.z = f.baseZ + sw.lean
        f.m.scale.x = f.baseS * sw.stretch
        n++
    }
    for (const c of anim.crowd) {
        c.m.position.y = c.y0 + crowdHop(tick, c.b, hype)
        c.m.rotation.z = Math.sin(tick * c.b.rate * 1.35 + c.b.ph) * 0.14 * hype
        n++
    }
    return n
}

// ---- summit horizon (#638) ---------------------------------------------------
// A gradient sky dome, a sun and a ring of distant peaks, all centred on the
// sky group's origin — index.jsx parks that origin on the camera every frame,
// so the range never runs out: the run always falls away into peaks.

// #8240 gap 3: the day dome was a 2px vertical gradient — a flat blue field
// with no horizontal character at all, so the sky read as a painted backdrop.
// The original carries high cirrus: thin filaments banded across the upper
// sky. Pure field (checks pin it): every u frequency is an integer or a
// periodic warp, so the dome's wrap seam never shows; world-fixed like the
// peak ring — the sun disc is re-anchored to the rider's heading each frame
// (index.jsx #665), so nothing in the dome may chase it. v runs 0 at the
// zenith to 1 at the nadir of the dome canvas; wisps live between them.
const CIRRUS_BANDS = Array.from({ length: 6 }, (_, b) => ({
    cb: 26 + hash(b * 7.13 + 1) * 86,             // centre row
    hb: 6 + hash(b * 3.71 + 2) * 10,              // half height, rows
    fu: 1 + Math.floor(hash(b * 5.37 + 3) * 3),   // integer u cycles → wraps
    fv: (Math.PI * 2) / (2.5 + hash(b * 9.11 + 4) * 4), // filament period, rows
    ph: hash(b * 1.97 + 5) * Math.PI * 2,
    ph2: hash(b * 4.53 + 6) * Math.PI * 2,
    a: 0.14 + hash(b * 6.19 + 7) * 0.22,
}))
export function cirrusMask(u, v) {
    const TAU = Math.PI * 2
    const env = smooth01((v - 0.06) / 0.10) * smooth01((0.52 - v) / 0.16)
    if (env <= 0) return 0
    let m = 0
    for (let b = 0; b < CIRRUS_BANDS.length; b++) {
        const B = CIRRUS_BANDS[b]
        const band = Math.exp(-(((v * 256 - B.cb) / B.hb) ** 2))
        if (band < 0.02) continue
        const warp = TAU * (B.fu * u + 0.18 * Math.sin(TAU * 2 * u + B.ph2))
        const f = Math.sin(v * 256 * B.fv + warp + B.ph)
        m += B.a * band * smooth01((f - 0.25) / 0.7)
    }
    return Math.min(0.35, m) * env
}
// Lerp the dome's base gradient toward a warm white (white pulled a third of
// the way to the theme's sun tint) by the cirrus alpha — high cloud catches
// the sun's colour, not the zenith's.
function paintCirrus(ctx, W, T) {
    const sr = (T.sun >> 16) & 255, sg = (T.sun >> 8) & 255, sb = T.sun & 255
    const tr = 255 + (sr - 255) * 0.35, tg = 255 + (sg - 255) * 0.35, tb = 255 + (sb - 255) * 0.35
    const img = ctx.getImageData(0, 0, W, 256)
    const d = img.data
    for (let y = 0; y < 256; y++) {
        const v = y / 255
        for (let x = 0; x < W; x++) {
            const a = cirrusMask(x / W, v)
            if (a <= 0.004) continue
            const o = (y * W + x) * 4
            d[o] += (tr - d[o]) * a
            d[o + 1] += (tg - d[o + 1]) * a
            d[o + 2] += (tb - d[o + 2]) * a
        }
    }
    ctx.putImageData(img, 0, 0)
}

export function buildSky(course) {
    const T = THEMES[course.theme]
    const g = new THREE.Group()

    const cvs = document.createElement('canvas')
    // #8240 gap 3: 1024px on the day theme so the cirrus has somewhere to
    // live; night/dusk keep the 2px column (their sky work is its own gap).
    const wide = course.theme === 'day'
    cvs.width = wide ? 1024 : 2; cvs.height = 256
    const ctx = cvs.getContext('2d')
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    const hex = (v) => `#${v.toString(16).padStart(6, '0')}`
    grad.addColorStop(0, hex(T.skyTop)); grad.addColorStop(0.62, hex(T.sky)); grad.addColorStop(1, hex(T.fog))
    ctx.fillStyle = grad; ctx.fillRect(0, 0, cvs.width, 256)
    if (wide) paintCirrus(ctx, cvs.width, T)
    const skyTex = new THREE.CanvasTexture(cvs)
    skyTex.colorSpace = THREE.SRGBColorSpace
    const dome = new THREE.Mesh(new THREE.SphereGeometry(800, 20, 14), new THREE.MeshBasicMaterial({
        map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false,
    }))
    dome.position.y = -60
    g.add(dome)

    // low enough to sit inside the chase-cam frame, just above the ridge line;
    // index.jsx re-anchors it each frame relative to the rider's heading (#665)
    const sd = SUN[course.theme] || SUN.day
    // #4406 art pass: the disc carries its own luminance — hot white core,
    // theme tint through the mids, a slightly darker, softened limb. A flat
    // single-colour disc reads as a decal at MODERN; centre→rim falloff makes
    // it a ball of light. Painted per theme on a shared 128px canvas.
    const discCvs = document.createElement('canvas')
    discCvs.width = discCvs.height = 128
    const dctx = discCvs.getContext('2d')
    // #8240 gap 3: the white core used to run out to r=0.34 and the tint to
    // r=0.9, so at chase-cam size the disc read as a plain white oval. Smaller
    // hot core, tint through the body, one darker limb stop (0.86 of the tint)
    // so the edge falls off like a ball of light instead of a decal.
    // #12189 item 3: still a featureless blob at 1280x720 — the day tint
    // 0xfff3d0 is pale enough that a white core and the tint differ by a
    // dozen levels, and the additive halo's inner glow landed on top of the
    // core, washing both flat. Widen the separation (pure white core, tint
    // pulled 7% down through the body, limb 26% down) and move the halo to a
    // ring that glows around the limb instead of over the core.
    const shade = (f) => hex(((Math.round(((T.sun >> 16) & 255) * f) << 16)
        | (Math.round(((T.sun >> 8) & 255) * f) << 8)
        | Math.round((T.sun & 255) * f)))
    const limbHex = shade(0.70)
    const dg = dctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    dg.addColorStop(0, 'rgba(255,255,255,1)')
    dg.addColorStop(0.26, 'rgba(255,252,240,1)')
    dg.addColorStop(0.52, shade(0.93))
    dg.addColorStop(0.80, limbHex)
    // hold the limb opaque to r=0.90 and fade only the outer tenth: a disc
    // with a defined edge reads as a ball of light, the old 16% fade read as glow
    dg.addColorStop(0.90, limbHex)
    dg.addColorStop(1, `${limbHex}00`)
    dctx.fillStyle = dg
    dctx.fillRect(0, 0, 128, 128)
    const discTex = new THREE.CanvasTexture(discCvs)
    discTex.colorSpace = THREE.SRGBColorSpace
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(course.theme === 'dusk' ? 46 : 30, 40), new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false, fog: false }))
    sunDisc.renderOrder = -2 // behind the halo sprite, in front of the dome
    sunDisc.position.set(Math.sin(sd.az) * Math.cos(sd.el) * 680, Math.sin(sd.el) * 680, Math.cos(sd.az) * Math.cos(sd.el) * 680)
    sunDisc.lookAt(0, sunDisc.position.y * 0.4, 0)
    g.add(sunDisc)
    // #3900: bloom halo — a soft additive glow wrapped around the disc so the
    // sun sits in the sky instead of being pasted onto it. Child of the disc,
    // so index.jsx's per-frame anchoring carries it for free; additive over a
    // bright sky still reads, the night moon gets a thinner veil.
    // #4406: the inner stop used to sit at r=12 — a constant-alpha core whose
    // edge kinked visibly against the disc (the hard two-tone line the critique
    // caught). Fall off from the exact centre so every solar edge is smooth.
    // #12189 item 3: the halo is now a RING. The disc spans the halo's inner
    // 1/3.4 (r<0.294), where the old centre-weighted glow added its brightest
    // light straight onto the disc core and flattened the #12189 structure;
    // the ring holds alpha 0 across that span and peaks just outside the limb,
    // so the glow wraps the ball of light instead of bleaching it. The zero
    // plateau ends where the slope starts at zero alpha, so there is no #4406
    // kink to reintroduce.
    const haloCvs = document.createElement('canvas')
    haloCvs.width = haloCvs.height = 128
    const hctx = haloCvs.getContext('2d')
    const hg = hctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    hg.addColorStop(0, 'rgba(255,255,255,0)')
    hg.addColorStop(0.30, 'rgba(255,255,255,0)')
    hg.addColorStop(0.46, 'rgba(255,255,255,0.22)')
    hg.addColorStop(0.75, 'rgba(255,255,255,0.06)')
    hg.addColorStop(1, 'rgba(255,255,255,0)')
    hctx.fillStyle = hg
    hctx.fillRect(0, 0, 128, 128)
    const haloTex = new THREE.CanvasTexture(haloCvs)
    haloTex.colorSpace = THREE.SRGBColorSpace
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex, color: T.sun, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
        opacity: course.theme === 'night' ? 0.4 : 0.75,
    }))
    const haloR = (course.theme === 'dusk' ? 46 : 30) * 3.4
    halo.scale.set(haloR * 2, haloR * 2, 1)
    sunDisc.add(halo)
    g.userData.sun = sunDisc
    g.userData.theme = course.theme

    // peaks ring (#665): rocky bodies with snow caps on the taller, luckier
    // peaks — varied silhouettes so the horizon range reads as mountains, not
    // sugar loaves. Bodies pick hazed rock; a lit minority catches the sun.
    // #3900: the skin is a strata canvas (snow-bright summit over a banded
    // rock body, snowline jittered by peakSkinLuma) and every body and cap
    // lerps toward the fog tint with aerialHaze — flat white single-tone cones
    // read as toys at MODERN; banding plus haze reads as distance.
    // #8240 gap 2: one skin per peak, each phase-locked so its lit meridian
    // faces PEAK_SUN_AZ whatever the cone's random spin — peakTone warms the
    // sun flank and cools the far one, so the range reads as lit mass.
    const peaks = peaksRing()
    const peakTex = peaks.map((pk) => {
        const phase = (((hash(pk.ang * 5.3) * Math.PI - PEAK_SUN_AZ) / (Math.PI * 2)) % 1 + 1) % 1
        const ptx = document.createElement('canvas')
        ptx.width = 96; ptx.height = 128
        const pctx = ptx.getContext('2d')
        const img = pctx.createImageData(96, 128)
        for (let py = 0; py < 128; py++) {
            const v = 1 - py / 127
            for (let px = 0; px < 96; px++) {
                const u = px / 95
                const l = peakSkinLuma(u, v)
                // #10638: soften the baked tone toward 1 — flat-shaded facets
                // already carry a hard light/shadow two-tone, and a full-contrast
                // texture terminator landing inside one facet doubled it into a
                // muddy dark smudge at race distance. The texture now warms and
                // cools; the light does the two-tone.
                const t = 0.45 + 0.55 * peakTone(u, phase)
                const o = (py * 96 + px) * 4
                img.data[o] = clamp255(255 * l * (PEAK_TINT.shadow[0] + (PEAK_TINT.lit[0] - PEAK_TINT.shadow[0]) * t))
                img.data[o + 1] = clamp255(255 * l * (PEAK_TINT.shadow[1] + (PEAK_TINT.lit[1] - PEAK_TINT.shadow[1]) * t))
                img.data[o + 2] = clamp255(255 * l * (PEAK_TINT.shadow[2] + (PEAK_TINT.lit[2] - PEAK_TINT.shadow[2]) * t))
                img.data[o + 3] = 255
            }
        }
        pctx.putImageData(img, 0, 0)
        const tex = new THREE.CanvasTexture(ptx)
        tex.colorSpace = THREE.SRGBColorSpace
        return tex
    })
    const fogC = new THREE.Color(T.fog)
    const capCol = course.theme === 'night' ? 0x9aa4d8 : course.theme === 'dusk' ? 0xffe8dc : 0xf4f8ff
    const mixHex = (c, k) => {
        const col = new THREE.Color(Array.isArray(c) ? ((c[0] & 255) << 16) | ((c[1] & 255) << 8) | (c[2] & 255) : c)
        col.lerp(fogC, k)
        return col
    }
    for (let ti = 0; ti < peaks.length; ti++) {
        const pk = peaks[ti]
        // #6916 gap 2: tiered haze + flat-shaded facets — smooth normals on a
        // 3..6-seg cone melt the facets into one soft gradient (paper cut-out),
        // per-face normals make each flank a plane the sun either catches or
        // leaves in hemi shadow.
        const haze = hazeTier(aerialHaze(pk.dist))
        const peak = new THREE.Mesh(
            new THREE.ConeGeometry(pk.rad, pk.h, pk.segs),
            new THREE.MeshLambertMaterial({ color: mixHex(pk.lit ? T.peakSun : pk.cap ? T.peak : T.peakRock, haze), map: peakTex[ti], flatShading: true }),
        )
        peak.position.set(Math.sin(pk.ang) * pk.dist, -pk.h + pk.tip + pk.h / 2, Math.cos(pk.ang) * pk.dist)
        peak.scale.set(pk.sx, 1, pk.sz)
        peak.rotation.y = hash(pk.ang * 5.3) * Math.PI
        if (pk.cap) {
            // #10638: the cap used to be a steeper cone perched on the body, so
            // its base overhung the slope as a paper-hat seam ring. Match the
            // body's slope (dR/dy = -2*rad/h) and sink it a hair outside the
            // surface: the snow reads as a shell grown on the mountain, apex
            // clearing the tip, facets aligned (same segs + spin).
            const yb = pk.h * (0.56 + hash(pk.ang * 19.1) * 0.10)   // snowline, from base
            const rb = pk.rad * (1 - yb / pk.h)
            const rc = rb + pk.rad * 0.025
            const hc = rc * pk.h / pk.rad
            // openEnded: a base disc would show its underside annulus as a
            // seam ring from the chase cam — the body cone fills the view below.
            const cap = new THREE.Mesh(new THREE.ConeGeometry(rc, hc, pk.segs, 1, true), new THREE.MeshLambertMaterial({ color: mixHex(capCol, haze * 0.9), flatShading: true }))
            cap.position.y = yb - pk.h / 2 + hc / 2
            cap.rotation.y = peak.rotation.y
            peak.add(cap)
        }
        g.add(peak)
    }

    // #9283 item 1: treeline break — a band of pines skirt the lower slope of
    // every peak, so each cone reads as a mountain with a forest hem instead
    // of one unshaded tone from base to tip. The band sits under the snowline
    // (f ≤ 0.29 of the cone; the #10638 cap shell starts at 0.56) and the
    // per-instance colour carries that peak's own haze tier, so the hem recedes
    // with the range instead of pasting one green ring on the horizon. One
    // InstancedMesh for the whole ring — a single draw call; the plan is
    // hash-seeded so every load grows the same forest (same law as peaksRing).
    {
        const treeGeo = new THREE.ConeGeometry(1, 1, 5)
        const treeMat = new THREE.MeshLambertMaterial({ color: 0xffffff })
        const base = course.theme === 'night' ? new THREE.Color(0x1c2a44)
            : course.theme === 'dusk' ? new THREE.Color(0x2a4a46)
                : new THREE.Color(0x2c6a3a)
        const entries = []
        for (let ti = 0; ti < peaks.length; ti++) {
            const pk = peaks[ti]
            const spin = hash(pk.ang * 5.3) * Math.PI
            const px = Math.sin(pk.ang) * pk.dist
            const pz = Math.cos(pk.ang) * pk.dist
            const py = -pk.h + pk.tip + pk.h / 2
            const cs = Math.cos(spin), sn = Math.sin(spin)
            // #10638: 6–12 trees of 9–17 m were sub-pixel at 420–720 m — the
            // hem read as dirt smudges, not a forest. Bigger and denser so the
            // band reads as pines at race distance (still under the snowline).
            const n = 10 + Math.floor(hash(ti * 41.3 + 5.7) * 10)
            const haze = hazeTier(aerialHaze(pk.dist))
            const col = base.clone().lerp(fogC, Math.min(1, haze * 0.92 + 0.04))
            for (let k = 0; k < n; k++) {
                const f = 0.05 + hash(ti * 3.1 + k * 7.7) * 0.24      // up from the cone base
                const a = hash(ti * 11.9 + k * 3.3) * Math.PI * 2     // around the cone
                const r = pk.rad * (1 - f) * (1.0 + hash(ti * 5.5 + k * 1.9) * 0.05)
                const th = 16 + hash(ti * 13.1 + k * 9.4) * 14        // tree height, m (#10638)
                // cone-local surface point, base sunk a little into the slope
                const lx = Math.cos(a) * r
                const lz = Math.sin(a) * r
                const ly = -pk.h / 2 + f * pk.h - th * 0.12 + th / 2
                // peak transform T · Ry(spin) · S(sx,1,sz) applied to the local point
                const ex = pk.sx * lx, ez = pk.sz * lz
                entries.push({
                    x: px + cs * ex + sn * ez,
                    y: py + ly,
                    z: pz - sn * ex + cs * ez,
                    rw: th * 0.21, th, col,
                })
            }
        }
        const im = new THREE.InstancedMesh(treeGeo, treeMat, entries.length)
        const m4 = new THREE.Matrix4()
        const q = new THREE.Quaternion()
        const v = new THREE.Vector3()
        const sc = new THREE.Vector3()
        entries.forEach((e, i) => {
            m4.compose(v.set(e.x, e.y, e.z), q, sc.set(e.rw, e.th, e.rw))
            im.setMatrixAt(i, m4)
            im.setColorAt(i, e.col)
        })
        im.instanceMatrix.needsUpdate = true
        if (im.instanceColor) im.instanceColor.needsUpdate = true
        g.add(im)
    }
    return g
}

// ---- Cloud sea under the summit gate (#1621) --------------------------------
// The original opens every mountain above the cloud line: the countdown stands
// on the summit and the whole face falls away into a sea of clouds, so the top
// reads as the top of the range. Pure plan first (world space, deterministic
// from the course idx — same law as peaksRing/sceneryPlan), then the render.
// The sea is DECOR: terrainY, physics, scoring and stateHash never touch it —
// the board flies through, never stands on.
export const CLOUD_LAYER = {
    below: 10,   // layer top, m below the gate altitude
    above: 26,   // layer bottom
    hole: 30,    // keep this radius around the gate clear — the board starts ABOVE
    ahead: 120,  // the sea centres this far down the run from the gate
    radius: 300, // how wide the sea spreads around its centre
    count: 56,
    minR: 14, maxR: 46,
    minA: 0.40, maxA: 0.80,
}

// Deterministic world-space cloud entries: a wide sea centred `ahead` down the
// run, banding between `below` and `above` m under the gate altitude, with a
// hard clear hole around the gate so the board breaks THROUGH the layer in the
// drop — it never starts inside it.
export function cloudPlan(course) {
    const L = CLOUD_LAYER
    const P0 = slopePos(course, 0, 0)
    const th = P0.th
    const cx = P0.x + Math.sin(th) * L.ahead
    const cz = P0.z + Math.cos(th) * L.ahead
    const yTop = P0.y - L.below
    const yBot = P0.y - L.above
    const seed = 1000 + course.idx * 77
    const entries = []
    for (let i = 0; i < L.count; i++) {
        const ang = hash(seed * 1.37 + i * 7.31) * Math.PI * 2
        const dist = L.hole + (L.radius - L.hole) * Math.sqrt(hash(seed * 2.71 + i * 3.97))
        let ex = cx + Math.cos(ang) * dist
        let ez = cz + Math.sin(ang) * dist
        const dx = ex - P0.x, dz = ez - P0.z
        const dp = Math.hypot(dx, dz)
        if (dp < L.hole) {  // the hole is measured at the gate, not the centre
            if (dp < 1e-6) { ex = P0.x + L.hole; ez = P0.z }
            else { ex = P0.x + (dx / dp) * L.hole; ez = P0.z + (dz / dp) * L.hole }
        }
        entries.push({
            x: ex,
            y: yTop - (yTop - yBot) * hash(seed * 3.37 + i * 5.11),
            z: ez,
            r: L.minR + (L.maxR - L.minR) * hash(seed * 4.19 + i * 2.23),
            a: L.minA + (L.maxA - L.minA) * hash(seed * 5.23 + i * 4.7),
        })
    }
    return { entries, gateY: P0.y, top: yTop, layerY: P0.y - (L.below + L.above) / 2, cx, cz }
}

let cloudTexCache = null
// #3898 art pass: a soft radial ball reads as a sun-glare orb against a bright
// day sky (critique #1). Repaint as a cumulus — a lobe cluster builds a fluffy
// silhouette, a cool gradient shades the underside, the core stays hollow (no
// burning white), and a thin lit rim caps the topside. Fixed lobe table: no
// RNG, same 128px canvas, same single shared sprite texture for the sea.
function cloudPuffTexture() {
    if (cloudTexCache) return cloudTexCache
    const cvs = document.createElement('canvas')
    cvs.width = cvs.height = 128
    const ctx = cvs.getContext('2d')
    // lobes: wide low row + small high row, flat-ish base (a deck, not a ball)
    const LOBES = [
        [38, 74, 26], [64, 62, 30], [90, 72, 24], [52, 48, 20], [76, 44, 18],
        [26, 68, 16], [102, 66, 14], [64, 80, 30], [46, 80, 22], [82, 80, 22],
    ]
    ctx.filter = 'blur(3px)'
    for (const [lx, ly, lr] of LOBES) {
        const g = ctx.createRadialGradient(lx, ly, lr * 0.15, lx, ly, lr)
        g.addColorStop(0, 'rgba(255,255,255,0.42)')
        g.addColorStop(0.7, 'rgba(255,255,255,0.22)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = g
        ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2)
    }
    ctx.filter = 'none'
    // underside shade + lit top rim, clipped to the puff's own alpha
    ctx.globalCompositeOperation = 'source-atop'
    const band = ctx.createLinearGradient(0, 30, 0, 108)
    band.addColorStop(0, 'rgba(255,255,255,0.55)')
    band.addColorStop(0.45, 'rgba(255,255,255,0)')
    band.addColorStop(1, 'rgba(150,160,185,0.40)')
    ctx.fillStyle = band
    ctx.fillRect(0, 0, 128, 128)
    ctx.globalCompositeOperation = 'source-over'
    cloudTexCache = new THREE.CanvasTexture(cvs)
    cloudTexCache.colorSpace = THREE.SRGBColorSpace
    return cloudTexCache
}

// Theme-tinted soft sprite puffs laid out by cloudPlan: white day, pink-cream
// dusk, moonlit indigo night. Wider than tall — a deck, not a ball.
export function buildClouds(course) {
    const plan = cloudPlan(course)
    const g = new THREE.Group()
    const tex = cloudPuffTexture()
    const tint = course.theme === 'night' ? 0x93a0d6 : course.theme === 'dusk' ? 0xffd7bd : 0xffffff
    for (const e of plan.entries) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: tex, color: tint, transparent: true, opacity: e.a, depthWrite: false,
        }))
        sp.position.set(e.x, e.y, e.z)
        sp.scale.set(e.r * 2, e.r * 1.55, 1)
        g.add(sp)
    }
    g.userData = { plan, layerY: plan.layerY, top: plan.top, gateY: plan.gateY }
    return g
}

// ---- shelf props (#638) ------------------------------------------------------
// Real CC0 models from the shared shelf (public/models/shelf.json), scattered
// by the sceneryPlan in course.js. Templates are cached per id+theme; clones
// share geometry (keepGeo marks them so teardown does not dispose shared
// buffers). The game never blocks on this — buildScenery paints primitives
// first, attachShelf upgrades when the GLBs land.
const shelfTemplates = new Map()

async function shelfTemplate(id, theme) {
    const key = `${id}|${theme}`
    if (!shelfTemplates.has(key)) {
        const { loadModel } = await import('../../utils/modelShelf.js')
        const src = await loadModel(id)
        const tint = theme === 'night' ? 0x5a66b0 : theme === 'dusk' ? 0xffcfa0 : null
        if (tint) {
            src.traverse((o) => {
                if (o.isMesh && o.material) {
                    o.material = o.material.clone()
                    o.material.color = o.material.color.clone().multiply(new THREE.Color(tint))
                }
            })
        }
        shelfTemplates.set(key, src)
    }
    return shelfTemplates.get(key)
}

// #808 facing law: an 'across' prop shows its face to the racing line from
// whichever side it sits on. Local +z is the shelf front; +x in slopePos is
// the rider's right, so the centre of the piste lies along sign(x)·(cos th,
// -sin th) from the prop — a front of (sin ry, cos ry) matches at
// ry = th + sign(x)·π/2. The old `-th` ignored the side, so one stand in
// every pair showed the field its back.
export const acrossYaw = (e, p) => p.th + Math.sign(e.x) * Math.PI / 2

// #844: the facing law covers the whole line-up, not just 'across'. An 'along'
// prop (track-side fences) is a panel whose long axis is its local x: the same
// side-aware yaw points its face at the racing line AND lays its length along
// the travel direction. The old `-p.th` was the #547 mirror with a side baked
// in — every right-hand fence showed the piste its back and both sides skewed
// by 2θ on curves.
export const propYaw = (e, p) => e.orient === 'rand' ? e.rot : acrossYaw(e, p)

// #975: honest degrade, per model. A placeholder survives exactly when its
// plan entry's shelf model failed to load — every other one gives way to its
// GLB. Pure, so the harness pins the rule without a fetch (the old code
// deleted every primitive the moment *any* GLB arrived).
export function primitivesToKeep(plan, models) {
    const keep = new Set()
    for (let k = 0; k < plan.length; k++) {
        const id = plan[k].id
        if ((isPhTree(id) || isPhRock(id)) && !models[id]) keep.add(k)
    }
    return keep
}

// #975: pull the swapped placeholders out of the world. Descendant walk, not
// children-only: buildScenery returns a Group that index.jsx nests inside the
// world, and a children-only scan let every primitive survive the swap (the
// look double-drew and nothing failed — until the browser gate counted to 360).
export function swapPlaceholders(group, plan, models) {
    const keep = primitivesToKeep(plan, models)
    const doomed = []
    group.traverse((o) => { const k = o.userData.ph; if (k != null && !keep.has(k)) doomed.push(o) })
    for (const o of doomed) {
        o.parent.remove(o)
        o.traverse((q) => { if (q.geometry) q.geometry.dispose() })
    }
    return doomed.length
}

export async function attachShelf(course, group, alive = () => true) {
    const plan = sceneryPlan(course)
    const ids = [...new Set(plan.map((p) => p.id))]
    const models = {}
    await Promise.all(ids.map(async (id) => {
        try { models[id] = await shelfTemplate(id, course.theme) } catch { models[id] = null }
    }))
    if (!alive()) return 0
    // #975: the scenery group nests inside world — traverse descendants, or
    // the primitives never leave and every prop double-draws with its GLB.
    swapPlaceholders(group, plan, models)
    // #791 slice 11: flags + spectators get tagged for the frame-loop animator;
    // index.jsx drives animateDecor(world, tick, hype) every frame.
    const anim = { flags: [], crowd: [] }
    group.userData.anim = anim
    const gs0 = plan.find((e) => e.id === 'grandstand')
    group.userData.standS = gs0 ? gs0.s : Infinity
    const crowdGeo = new THREE.BoxGeometry(0.26, 0.22, 0.22)
    const nightTint = course.theme === 'night' ? 0.5 : course.theme === 'dusk' ? 0.82 : 1
    let n = 0
    for (const e of plan) {
        const src = models[e.id]
        if (!src) continue
        const m = src.clone(true)
        m.userData.keepGeo = 1
        if (e.tint != null) {
            m.traverse((o) => {
                if (o.isMesh && o.material) {
                    o.material = o.material.clone()
                    o.material.color.multiplyScalar(e.tint)
                }
            })
        }
        const p = slopePos(course, e.s, e.x)
        m.position.set(p.x, p.y - 0.05, p.z)
        m.scale.setScalar(e.scale)
        m.rotation.y = propYaw(e, p)
        if (e.id === 'flag') {
            anim.flags.push({
                m, s: e.s, phase: hash(e.s * 0.31 + e.x * 7.7) * Math.PI * 2,
                baseZ: m.rotation.z, baseS: e.scale,
            })
        }
        if (e.id === 'grandstand') {
            const seed = Math.round(e.s * 7 + e.x * 13.1)
            for (const b of crowdPlan(seed)) {
                const c = new THREE.Mesh(crowdGeo, new THREE.MeshLambertMaterial({
                    color: new THREE.Color(b.c).multiplyScalar(nightTint),
                }))
                c.position.set(b.x, b.y, b.z)
                m.add(c)
                anim.crowd.push({ m: c, y0: b.y, b })
            }
        }
        group.add(m)
        n++
    }
    return n
}

export function makeSprite(color) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30)
    g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(1, `rgba(${color},0)`)
    x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    const t = new THREE.CanvasTexture(c)
    return t
}

// ---- rider rig -------------------------------------------------------------
// root -> yaw (heading + spin) -> roll (tilt + flip) -> body parts.

function buildPrimitiveBody(roll, color) {
    const mat = new THREE.MeshLambertMaterial({ color })
    const dark = new THREE.MeshLambertMaterial({ color: 0x20242c })
    const suit = new THREE.MeshLambertMaterial({ color: 0xf2f2f5 })
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.44), mat)
    board.position.y = 0.05
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.3), dark)
    bootL.position.set(0.42, 0.22, 0)
    const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.3), dark)
    bootR.position.set(-0.42, 0.22, 0)
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.3), suit)
    legs.position.set(0, 0.55, 0)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.66, 0.34), mat)
    torso.position.set(0, 1.05, 0)
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), suit)
    armL.position.set(0.42, 1.12, 0)
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), suit)
    armR.position.set(-0.42, 1.12, 0)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshLambertMaterial({ color: 0xa8d8ef }))
    head.position.set(0, 1.52, 0)
    const gog = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.24), new THREE.MeshBasicMaterial({ color: 0xffc23e }))
    gog.position.set(0, 1.55, 0.12)
    roll.add(board, bootL, bootR, legs, torso, armL, armR, head, gog)
    return { board, legs, torso, armR, head }
}

export function makeRider(color) {
    const root = new THREE.Group()
    const yaw = new THREE.Group()
    const roll = new THREE.Group()
    root.add(yaw); yaw.add(roll)
    const parts = buildPrimitiveBody(roll, color)
    root.userData = { yaw, roll, ...parts }
    return root
}

// ---- hero rider (#548) -----------------------------------------------------
// KayKit Adventurers "Rogue_Hooded" (CC0) — public/models/characters/rogue.glb.
// Pose bases are baked frames of the pack's own clips (Idle / Jump_Start /
// Jump_Idle / Sit_Chair_Pose); tuck, grab and tumble are those bases plus
// authored per-bone offsets. Every bone blends toward its target each frame,
// so pose changes read as motion, never as pops.

export const HERO_POSES = ['stand', 'tuck', 'crouch', 'air', 'grab', 'grabFlat', 'grabIndy', 'grabMethod', 'grabSalis', 'grabNose', 'grabTail', 'tumble', 'manual']

// #620: every rider rides a real CC0 KayKit body (one per sim.js id).
// The whole Adventurers pack shares one skeleton, so the pose bases,
// STANCE and OFFS below transfer to all six riders unchanged. rider 5
// reuses the hooded rogue (the pack ships exactly five bodies).
export const RIDER_MODELS = ['rogue', 'knight', 'barbarian', 'mage', 'rogue_plain', 'rogue']

const modelUrl = (file) => `${(import.meta.env && import.meta.env.BASE_URL) || '/'}models/characters/${file}.glb`
const HERO_HEIGHT = 1.74

function sampleClip(clip, time) {
    const pose = {}
    for (const tr of clip.tracks) {
        const dot = tr.name.lastIndexOf('.')
        const bone = tr.name.slice(0, dot)
        const prop = tr.name.slice(dot + 1)
        const v = tr.evaluate
            ? tr.evaluate(time, new Float32Array(tr.getValueSize()))
            : tr.createInterpolant(new Float32Array(tr.getValueSize())).evaluate(time)
        const e = pose[bone] || (pose[bone] = {})
        if (prop === 'position') e.p = [v[0], v[1], v[2]]
        else if (prop === 'quaternion') e.q = [v[0], v[1], v[2], v[3]]
    }
    return pose
}

const eul = new THREE.Euler()
const mulQ = new THREE.Quaternion()

// per-bone euler offsets (radians, bone-local axes), composed onto the base.
// Bone keys must match the RUNTIME names: GLTFLoader runs every node name
// through PropertyBinding.sanitizeNodeName, which strips the dots the KayKit
// pack ships ("foot.l" -> "footl"). Dotted keys here were silent no-ops (#615).
const STANCE = {
    hips: [0, 0.55, 0],
    spine: [0, 0.5, 0],
    chest: [0, 0.25, 0],
    head: [0.02, -1.3, 0],
    footl: [0, -0.55, 0],
    footr: [0, -0.55, 0],
}
const OFFS = {
    tuck: {
        hips: [0, 0, 0, -0.10], spine: [0.45, 0, 0], chest: [0.8, 0, 0], head: [-0.5, 0, 0],
        'upperlegl': [0.9, 0, 0.05], 'lowerlegl': [-1.65, 0, 0], footl: [0.7, 0, 0],
        'upperlegr': [0.8, 0, -0.05], 'lowerlegr': [-1.55, 0, 0], footr: [0.7, 0, 0],
        'upperarml': [1.1, 0, 0.4], 'lowerarml': [1.5, 0, 0],
        'upperarmr': [1.1, 0, -0.4], 'lowerarmr': [1.5, 0, 0],
    },
    crouch: {
        hips: [0, 0, 0, -0.16], spine: [0.2, 0, 0], chest: [0.28, 0, 0], head: [-0.12, 0, 0],
        'upperlegl': [0.75, 0, 0.04], 'lowerlegl': [-1.5, 0, 0], footl: [0.6, 0, 0],
        'upperlegr': [0.68, 0, -0.04], 'lowerlegr': [-1.42, 0, 0], footr: [0.6, 0, 0],
        'upperarml': [0.5, 0, 0.25], 'lowerarml': [0.8, 0, 0],
        'upperarmr': [0.5, 0, -0.25], 'lowerarmr': [0.8, 0, 0],
    },
    // #615: boardslide grab — the torso leans to the nose so the reaching
    // hand lands on the nose-edge band (probe: grabReach l.d ~0.18), the
    // balance arm lifts outboard, and the legs stay planted (the air base's
    // tuck is un-tucked, foot toes pitched, so the boots weld to the deck).
    grab: {
        hips: [0.75, 0.18, 0], spine: [1.0, 0.15, 0], chest: [1.15, 0.1, 0], head: [1.25, -0.25, 0],
        'upperarml': [2.45, 0, 0.45], 'lowerarml': [-0.15, 0, 0],
        'upperarmr': [2.0, 0, -0.7], 'lowerarmr': [0.8, 0, 0],
        'upperlegl': [0.5, 0, 0.05], 'lowerlegl': [-1.3, 0, 0], footl: [1.0, 0, 0],
        'upperlegr': [0.6, 0, -0.05], 'lowerlegr': [-1.2, 0, 0], footr: [0.7, 0, 0],
    },
    // #791 slice 6: one pose per named grab — the reach arm follows the hand,
    // the torso twist follows the edge, fore/aft lean follows the spot. Legs
    // stay on the base grab's leg values so the boot weld never wanders.
    grabNose: {
        hips: [0.75, 0.18, 0], spine: [1.0, 0.15, 0], chest: [1.15, 0.1, 0], head: [1.25, -0.25, 0],
        'upperarml': [2.45, 0, 0.45], 'lowerarml': [-0.15, 0, 0],
        'upperarmr': [2.0, 0, -0.7], 'lowerarmr': [0.8, 0, 0],
        'upperlegl': [0.5, 0, 0.05], 'lowerlegl': [-1.3, 0, 0], footl: [1.0, 0, 0],
        'upperlegr': [0.6, 0, -0.05], 'lowerlegr': [-1.2, 0, 0], footr: [0.7, 0, 0],
    },
    grabFlat: {
        hips: [0.42, 0.18, 0], spine: [0.7, 0.15, 0], chest: [0.8, 0.1, 0], head: [0.9, -0.25, 0],
        'upperarml': [2.45, 0, 0.45], 'lowerarml': [-0.15, 0, 0],
        'upperarmr': [2.0, 0, -0.7], 'lowerarmr': [0.8, 0, 0],
        'upperlegl': [0.5, 0, 0.05], 'lowerlegl': [-1.3, 0, 0], footl: [1.0, 0, 0],
        'upperlegr': [0.6, 0, -0.05], 'lowerlegr': [-1.2, 0, 0], footr: [0.7, 0, 0],
    },
    grabIndy: {
        hips: [0.42, -0.18, 0], spine: [0.7, -0.15, 0], chest: [0.8, -0.1, 0], head: [0.9, 0.25, 0],
        'upperarml': [2.0, 0, 0.7], 'lowerarml': [0.8, 0, 0],
        'upperarmr': [2.45, 0, -0.45], 'lowerarmr': [-0.15, 0, 0],
        'upperlegl': [0.5, 0, 0.05], 'lowerlegl': [-1.3, 0, 0], footl: [1.0, 0, 0],
        'upperlegr': [0.6, 0, -0.05], 'lowerlegr': [-1.2, 0, 0], footr: [0.7, 0, 0],
    },
    grabMethod: {
        hips: [0.36, -0.42, 0], spine: [0.62, -0.34, 0], chest: [0.74, -0.24, 0], head: [0.86, 0.3, 0],
        'upperarml': [1.9, 0, 0.7], 'lowerarml': [0.85, 0, 0],
        'upperarmr': [2.62, 0, -0.32], 'lowerarmr': [-0.2, 0, 0],
        'upperlegl': [0.5, 0, 0.05], 'lowerlegl': [-1.3, 0, 0], footl: [1.0, 0, 0],
        'upperlegr': [0.6, 0, -0.05], 'lowerlegr': [-1.2, 0, 0], footr: [0.7, 0, 0],
    },
    grabSalis: {
        hips: [0.36, -0.42, 0], spine: [0.62, -0.34, 0], chest: [0.74, -0.24, 0], head: [0.86, 0.3, 0],
        'upperarml': [2.62, 0, 0.32], 'lowerarml': [-0.2, 0, 0],
        'upperarmr': [1.9, 0, -0.7], 'lowerarmr': [0.85, 0, 0],
        'upperlegl': [0.5, 0, 0.05], 'lowerlegl': [-1.3, 0, 0], footl: [1.0, 0, 0],
        'upperlegr': [0.6, 0, -0.05], 'lowerlegr': [-1.2, 0, 0], footr: [0.7, 0, 0],
    },
    grabTail: {
        hips: [-0.4, -0.18, 0], spine: [-0.6, -0.15, 0], chest: [-0.7, -0.1, 0], head: [0.2, 0.25, 0],
        'upperarml': [1.2, 0, 0.5], 'lowerarml': [0.9, 0, 0],
        'upperarmr': [1.7, 0, -0.95], 'lowerarmr': [0.35, 0, 0],
        'upperlegl': [0.5, 0, 0.05], 'lowerlegl': [-1.3, 0, 0], footl: [1.0, 0, 0],
        'upperlegr': [0.6, 0, -0.05], 'lowerlegr': [-1.2, 0, 0], footr: [0.7, 0, 0],
    },
    tumble: {
        hips: [0, 0.3, 0], spine: [-0.35, -0.2, 0], chest: [-0.2, -0.1, 0], head: [0.5, 0.35, 0],
        'upperarml': [-0.5, 0, 1.2], 'lowerarml': [0.3, 0, 0],
        'upperarmr': [-2.9, 0, -0.4], 'lowerarmr': [0.5, 0, 0],
        'upperlegl': [0.8, 0, 0.35], 'lowerlegl': [-0.9, 0, 0], footl: [0.3, 0, 0],
        'upperlegr': [-0.4, 0, -0.35], 'lowerlegr': [0.6, 0, 0],
    },
    air: {
        'upperlegl': [0.12, 0, 0.06], 'lowerlegl': [-0.35, 0, 0],
        'upperlegr': [0.1, 0, -0.06], 'lowerlegr': [-0.3, 0, 0],
    },
    // #3901 manual — weight over the tail: torso leans back, chin up the fall
    // line, front leg extended to the deck, back leg loaded, balance arm out.
    // Deck nose-up pitch rides roll.rotation.z in poseRider (the somersault
    // axis, #904), not the pose table, so the boot weld still solves.
    manual: {
        hips: [0, 0, 0, -0.04], spine: [-0.3, 0, 0], chest: [-0.42, 0, 0], head: [0.52, 0, 0],
        'upperlegl': [0.42, 0, 0.05], 'lowerlegl': [-0.95, 0, 0], footl: [0.5, 0, 0],
        'upperlegr': [-0.34, 0, -0.05], 'lowerlegr': [0.2, 0, 0], footr: [0.62, 0, 0],
        'upperarml': [0.9, 0, 0.5], 'lowerarml': [0.7, 0, 0],
        'upperarmr': [-0.8, 0, -0.35], 'lowerarmr': [0.5, 0, 0],
    },
}
const POSE_BASE = { stand: 'stand', tuck: 'stand', crouch: 'crouch', air: 'air', grab: 'air', grabFlat: 'air', grabIndy: 'air', grabMethod: 'air', grabSalis: 'air', grabNose: 'air', grabTail: 'air', tumble: 'air', manual: 'stand' }

function poseOffset(name, bone) {
    const a = STANCE[bone]
    const b = OFFS[name] && OFFS[name][bone]
    if (!a) return b || null
    if (!b) return a
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2], (a[3] || 0) + (b[3] || 0)]
}

function applyOffsets(base, name) {
    const t = {}
    for (const bone of Object.keys(base)) {
        const e = { p: base[bone].p ? [...base[bone].p] : null, q: base[bone].q ? [...base[bone].q] : null }
        const o = poseOffset(name, bone)
        if (o && e.p && o.length > 3) e.p = [e.p[0], e.p[1] + (o[3] || 0), e.p[2]]
        const r3 = o ? [o[0], o[1], o[2]] : [0, 0, 0]
        if (e.q) {
            eul.set(r3[0], r3[1], r3[2])
            mulQ.setFromEuler(eul)
            const q = new THREE.Quaternion(e.q[0], e.q[1], e.q[2], e.q[3]).multiply(mulQ)
            e.q = [q.x, q.y, q.z, q.w]
        }
        t[bone] = e
    }
    return t
}

function composeTargets(clips) {
    const bases = {
        stand: sampleClip(clips.Idle, 0),
        crouch: sampleClip(clips.Jump_Start, 0.34),
        air: sampleClip(clips.Jump_Idle, 0.3),
    }
    const targets = {}
    for (const name of HERO_POSES) targets[name] = applyOffsets(bases[POSE_BASE[name]], name)
    return targets
}

// The stand pose is the model's own Idle clip sampled around its loop (#615):
// pre-baked frames (stance offsets applied, same recipe as composeTargets) so
// the render loop only does a lookup — the rider breathes and shifts weight
// instead of sitting mannequin-still at the gate.
export function buildIdleRing(clips, n = 48) {
    const clip = clips.Idle
    if (!clip) return null
    const frames = []
    for (let i = 0; i < n; i++) frames.push(applyOffsets(sampleClip(clip, (i / n) * clip.duration), 'stand'))
    return { frames, n, duration: clip.duration }
}

// DEV: live-recompose one pose with a replacement offset table (probe loop)
export function retunePose(name, offs, hero) {
    OFFS[name] = offs
    hero.targets = composeTargets(hero.clips)
    if (hero.pose === name) hero.cur = {}
}

// #10660: the rig fit measures the BODY — the skinned meshes — not every mesh
// in the file. The mage ships an unskinned hat + cape whose bind bounds
// stretch the box past the other four bodies; fitting to them shrank the
// whole rig to 0.58 (the field rides 0.71-0.80) and the rider read as a
// half-size figure sunk between the bindings. Props keep their authored
// proportions because the scale is uniform. A file with no skinned mesh
// (none today) falls back to the whole-rig box.
export function fitHeroBox(rigRoot) {
    rigRoot.updateMatrixWorld(true)
    const box = new THREE.Box3()
    rigRoot.traverse((o) => { if (o.isSkinnedMesh) box.expandByObject(o) })
    if (box.isEmpty()) box.setFromObject(rigRoot)
    return box
}

export function makeHeroRider(color, modelFile = 'rogue', id = 0) {
    const root = new THREE.Group()
    const yaw = new THREE.Group()
    const roll = new THREE.Group()
    root.add(yaw); yaw.add(roll)
    const parts = buildPrimitiveBody(roll, color)
    root.userData = { yaw, roll, ...parts, hero: null }
    Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        fetch(modelUrl(modelFile)).then((res) => { if (!res.ok) throw new Error(`hero glb ${res.status}`); return res.arrayBuffer() }),
    ]).then(async ([mod, buf]) => {
        const gltf = await new mod.GLTFLoader().parseAsync(buf, '')
        const clips = {}
        for (const a of gltf.animations) clips[a.name] = a
        const rigRoot = gltf.scene.children.find((c) => c.name === 'Rig') || gltf.scene
        const bones = {}
        rigRoot.traverse((o) => { bones[o.name] = o })
        const box = fitHeroBox(rigRoot)
        const h = box.max.y - box.min.y
        const model = new THREE.Group()
        model.add(rigRoot)
        model.scale.setScalar(HERO_HEIGHT / h)
        model.position.y = -((box.min.y) * (HERO_HEIGHT / h))
        const board = makeBoard(color, id, id)
        roll.clear()
        roll.add(model, board)
        // #12191: the hero's trailing element rides the roll (not a bone) and
        // is parked on the chest by poseScarf every frame.
        const scarf = makeScarf()
        roll.add(scarf.group)
        root.userData.scarf = scarf
        // #5746: the GLB rig + board attach here, AFTER index.jsx's one-time
        // rig.traverse(castShadow), so nothing cast a shadow — the snow had no
        // cast contact under the pack. Re-arm the flag on every mesh we just added.
        roll.traverse((o) => { if (o.isMesh) o.castShadow = true })
        const bootGeo = new THREE.BoxGeometry(0.3, 0.22, 0.46)
        const bootMat = new THREE.MeshLambertMaterial({ color: 0x232830 })
        for (const side of ['l', 'r']) {
            const boot = new THREE.Mesh(bootGeo, bootMat)
            boot.position.set(0.02, -0.16, 0.06)
            boot.rotation.z = -0.12
            if (bones[`foot${side}`]) bones[`foot${side}`].add(boot)
        }
        root.userData.hero = {
            model, bones, board, clips,
            targets: composeTargets(clips),
            idleRing: buildIdleRing(clips),
            pose: 'stand',
            cur: {},
        }
        root.userData.armR = null
        root.userData.legs = null
    }).catch((e) => {
        console.error('[ssx] hero rider load failed:', e)
        root.userData.hero = false
    })
    return root
}

export function makeBoard(color, style = 0, id = 0) {
    const L = 1.78, NOSE = 0.16, WAIST = 0.17, TIPW = 0.19
    const shape = new THREE.Shape()
    shape.moveTo(L / 2, 0)
    shape.bezierCurveTo(L / 2 - NOSE, TIPW * 0.9, 0.15, WAIST, -0.45, WAIST * 1.02)
    shape.bezierCurveTo(-L / 2 + NOSE, TIPW * 0.95, -L / 2, TIPW * 0.4, -L / 2, 0)
    shape.bezierCurveTo(-L / 2, -TIPW * 0.4, -L / 2 + NOSE, -TIPW * 0.95, -0.45, -WAIST * 1.02)
    shape.bezierCurveTo(0.15, -WAIST, L / 2 - NOSE, -TIPW * 0.9, L / 2, 0)
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 14,
    })
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position
    const col = new Float32Array(pos.count * 3)
    // darker top base: the bright rider hues blow out on night/dusk snow (#615)
    const cA = new THREE.Color(color).multiplyScalar(0.72)
    const cB = new THREE.Color(0x10141c)
    const cTip = new THREE.Color(0xdfe6f0)
    const mixc = new THREE.Color()
    const paint = (x, a) => {
        switch (style % 6) {
            case 1: return cA
            case 2: return Math.floor(Math.abs(x) * 3.5) % 2 === 0 ? cTip : cA
            case 3: return cA.clone().lerp(cTip, a * 0.9)
            case 4: return a > 0.5 ? cA : cB
            case 5: return x > 0 ? cA : cTip
            default: return Math.sin(x * 6.2) > 0.15 ? cB : cA
        }
    }
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i)
        const a = Math.abs(x) / (L / 2)
        pos.setY(i, y + 0.16 * Math.pow(Math.max(0, a - 0.62) / 0.38, 2))
        if (y < 0.012) mixc.copy(cB)
        else if (a > 0.8) mixc.copy(cTip)
        else mixc.copy(paint(x, a))
        // #12189: the chase cam lives behind the rider, so the deck's tail is
        // the surface it sees — and a bright tail vanished into the snow (the
        // board read as a white sliver under the boots). Sink the tail third
        // toward the rim black: a dark line under and behind the rear boot at
        // every style and every rider hue, and a direction cue from above.
        if (y >= 0.012 && x < -0.42) {
            mixc.lerp(cB, Math.min(1, (-0.42 - x) / 0.5) * 0.85)
        }
        col[i * 3] = mixc.r; col[i * 3 + 1] = mixc.g; col[i * 3 + 2] = mixc.b
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }))
    mesh.position.y = 0.045
    mesh.userData.num = id + 1
    mesh.userData.logo = id % 6
    // #12191: dark edge rim — the steel-edge band of a real deck, drawn as a
    // slightly larger copy of the same extrusion. At chase-cam distance the
    // bright topsheet vanished into the white snow and the rider read as a
    // blob floating over the slope; the rim's side wall gives the board a dark
    // line under the boots from behind, and its top ring an outline from above.
    const rimGeo = geo.clone()
    // #12189: widened from 1.05/1.14 — at chase-cam distance the old margin was
    // a hairline (~1 px) and the dark ring never read; this keeps the outline
    // visible around the whole deck from behind and above.
    rimGeo.scale(1.06, 1, 1.38)
    const rim = new THREE.Mesh(rimGeo, new THREE.MeshLambertMaterial({ color: 0x141a22 }))
    mesh.add(rim)
    // livery decal: bib number + logo shape, unlit so it reads at night/dusk (#615)
    const tex = liveryTexture(id + 1, id % 6)
    const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.15),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    )
    decal.rotation.x = -Math.PI / 2
    decal.position.set(0.18, 0.072, 0)
    mesh.add(decal)
    return mesh
}

const liveryCanvases = new Map()

function liveryTexture(num, logo) {
    const key = `${num}|${logo}`
    if (!liveryCanvases.has(key)) {
        const c = document.createElement('canvas')
        c.width = 192; c.height = 64
        const x = c.getContext('2d')
        x.clearRect(0, 0, 192, 64)
        x.fillStyle = 'rgba(255,255,255,0.92)'
        x.font = '900 44px monospace'
        x.textAlign = 'center'
        x.textBaseline = 'middle'
        x.fillText(String(num), 72, 34)
        // per-rider logo mark (right of the bib)
        x.strokeStyle = 'rgba(255,255,255,0.92)'
        x.fillStyle = 'rgba(255,255,255,0.92)'
        x.lineWidth = 5
        x.lineJoin = 'round'
        const lx = 148, ly = 32
        x.beginPath()
        if (logo === 0) { // chevron
            x.moveTo(lx - 16, ly + 10); x.lineTo(lx, ly - 12); x.lineTo(lx + 16, ly + 10)
            x.stroke()
        } else if (logo === 1) { // star
            for (let i = 0; i < 5; i++) {
                const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5
                const b = a + Math.PI / 5
                const px = lx + Math.cos(a) * 16, py = ly + Math.sin(a) * 16
                i === 0 ? x.moveTo(px, py) : x.lineTo(px, py)
                x.lineTo(lx + Math.cos(b) * 7, ly + Math.sin(b) * 7)
            }
            x.closePath(); x.fill()
        } else if (logo === 2) { // bolt
            x.moveTo(lx + 4, ly - 16); x.lineTo(lx - 10, ly + 4); x.lineTo(lx - 1, ly + 4)
            x.lineTo(lx - 4, ly + 16); x.lineTo(lx + 10, ly - 4); x.lineTo(lx + 1, ly - 4)
            x.closePath(); x.fill()
        } else if (logo === 3) { // target
            x.arc(lx, ly, 14, 0, Math.PI * 2); x.stroke()
            x.arc(lx, ly, 5, 0, Math.PI * 2); x.fill()
        } else if (logo === 4) { // triangle
            x.moveTo(lx, ly - 15); x.lineTo(lx + 14, ly + 11); x.lineTo(lx - 14, ly + 11)
            x.closePath(); x.stroke()
        } else { // split bars
            x.fillRect(lx - 14, ly - 12, 9, 24)
            x.fillRect(lx + 5, ly - 12, 9, 24)
        }
        const t = new THREE.CanvasTexture(c)
        t.colorSpace = THREE.SRGBColorSpace
        liveryCanvases.set(key, t)
    }
    return liveryCanvases.get(key)
}

// map sim state to a hero pose name
export function heroPose(r, override) {
    if (override) return override
    if (r.tumble > 0) return 'tumble'
    if (r.air) return r.grab ? (GRAB_POSES[r.grabKind] || 'grab') : 'air'
    if (r.crouch) return 'crouch'
    if (r.manual) return 'manual'
    if (r.tuck) return 'tuck'
    if (r.scrub) return 'crouch'
    return 'stand'
}

const tmpQ = new THREE.Quaternion()
const tmpV = new THREE.Vector3()
const tmpV2 = new THREE.Vector3()

// #883: the boot weld is solved, not posed. Static per-pose offsets let boots
// float off the deck (air 0.07, the method/salis tilt 0.08) or sink into it
// (crouch -0.23) because the ankle was hand-tuned once per pose. This is the
// render-time half of the IK the gap asked for: after the pose blend, pin each
// boot's underside onto the deck-top surface (the same `deckTop` the
// grabReach/bootClear probes measure against) within a shallow press window.
// Tumble is exempt — a crash peeling the feet off the deck is the point.
const WELD_HI = 0
const WELD_LO = -0.045
function weldBoots(root, hero) {
    const roll = root.userData.roll
    root.updateMatrixWorld(true)
    for (const side of ['l', 'r']) {
        const foot = hero.bones[`foot${side}`]
        const boot = foot && foot.children.find((c) => c.isMesh)
        if (!boot) continue
        if (!boot.geometry.boundingBox) boot.geometry.computeBoundingBox()
        const gb = boot.geometry.boundingBox
        let low = Infinity, xs = 0, n = 0
        // the deck-side underside must be found in ROLL space: under grab/
        // invert rotations the world AABB min corner maps to the wrong end of
        // the boot and once fed back it diverges the clamp (#883)
        for (let i = 0; i < 8; i++) {
            tmpV.set(i & 1 ? gb.max.x : gb.min.x, i & 2 ? gb.max.y : gb.min.y, i & 4 ? gb.max.z : gb.min.z)
            boot.localToWorld(tmpV)
            roll.worldToLocal(tmpV)
            if (tmpV.y < low) low = tmpV.y
            xs += tmpV.x; n++
        }
        const cx = xs / n
        const a = Math.abs(cx) / 0.89
        const top = 0.115 + 0.16 * Math.pow(Math.max(0, a - 0.62) / 0.38, 2)
        const gap = low - top
        const target = Math.min(WELD_HI, Math.max(WELD_LO, gap))
        const dy = target - gap
        if (Math.abs(dy) < 2e-3 || !Number.isFinite(dy)) continue
        const below = roll.localToWorld(tmpV.set(cx, low, 0))
        const above = roll.localToWorld(tmpV2.set(cx, low + dy, 0))
        const d = foot.parent.worldToLocal(above).sub(foot.parent.worldToLocal(below))
        foot.position.add(d)
    }
}

// #967: named-grab hands are solved, not posed — the render-time arm IK the
// honest-gaps entry asked for (the same class of fix as weldBoots). The named
// grabs kept static reach-arm offsets, so Indy/Method/Salis/Flat hovered
// 0.44–0.68 m off the nose-edge band. After the pose blend (and the boot
// weld) the reach arm's wrist is FABRIK-solved onto the band the `grabReach`
// probe measures: 2-bone chain (upperarm→lowerarm), bend-preserving, run in
// ROLL space like the weld so grab/invert rotations can't map it to the wrong
// side. When the band point is past full extension the arm points at it and
// stops at the reachable sphere — no hyperextension. grabTail is exempt: its
// hand holds the tail, not the nose band (like tumble in the weld).
const REACH_ARM = { grab: 'l', grabFlat: 'l', grabNose: 'l', grabSalis: 'l', grabIndy: 'r', grabMethod: 'r' }
const GRAB_BAND = [-0.19, -0.095, 0, 0.095, 0.19]

function solveGrabHand(root, hero, side) {
    const roll = root.userData.roll
    const ua = hero.bones[`upperarm${side}`]
    const la = hero.bones[`lowerarm${side}`]
    const wr = hero.bones[`wrist${side}`]
    if (!ua || !la || !wr) return
    if (!ua.userData.grabBase) ua.userData.grabBase = ua.position.clone()
    const rp = (o) => roll.worldToLocal(o.getWorldPosition(tmpV.clone()))
    let S = rp(ua)
    let E = rp(la)
    let W = rp(wr)
    const l1 = E.distanceTo(S), l2 = W.distanceTo(E)
    if (l1 < 1e-3 || l2 < 1e-3) return
    let T = null, best = Infinity
    for (let i = 0; i <= 10; i++) {
        const x = 0.45 + (i / 10) * 0.44
        const top = 0.115 + 0.16 * Math.pow(Math.max(0, x / 0.89 - 0.62) / 0.38, 2)
        for (const z of GRAB_BAND) {
            const d = Math.hypot(W.x - x, W.y - top, W.z - z)
            if (d < best) { best = d; T = new THREE.Vector3(x, top, z) }
        }
    }
    if (!T) return
    if (best <= 0.06) { ua.position.copy(ua.userData.grabBase); return }
    const maxR = (l1 + l2) * 0.99
    // #971: the back-cross grabs sit further across than the capped scapula-drop
    // can reach; a snowboarder closes that span with a SPINE SIDE-FLEX — the torso
    // bends toward the band, carrying the reach shoulder forward and inboard so
    // FABRIK can finish. This lands Method (0.34 -> ~0.05). Salis — the mirrored
    // cross — lands via the coordinate fix below (#980). Gated on a real miss (best > 0.2) so grab/Flat/Indy/Nose, which
    // already land within 0.2 m on the drop alone, are untouched. Non-accumulating:
    // blendHero re-slams the spine/chest toward the posed target every frame (it
    // tracks the un-modified value), so the flex never walks the cycle.
    if (best > 0.2) {
        const spineB = hero.bones.spine
        const chestB = hero.bones.chest
        if (spineB && chestB) {
            const Os = rp(spineB)
            const toS = S.clone().sub(Os)
            const toT = T.clone().sub(Os)
            const lenS = toS.length(), lenT = toT.length()
            if (lenS > 1e-3 && lenT > 1e-3) {
                const cosA = Math.max(-1, Math.min(1, toS.dot(toT) / (lenS * lenT)))
                const ang = Math.min(1.0, Math.acos(cosA))
                flexBoneInRoll(roll, spineB, toS, toT, ang * 0.42)
                flexBoneInRoll(roll, chestB, toS, toT, ang * 0.58)
                root.updateMatrixWorld(true)
                S = rp(ua); E = rp(la); W = rp(wr)
                let b2 = Infinity
                for (let i = 0; i <= 10; i++) {
                    const x = 0.45 + (i / 10) * 0.44
                    const top = 0.115 + 0.16 * Math.pow(Math.max(0, x / 0.89 - 0.62) / 0.38, 2)
                    for (const z of GRAB_BAND) {
                        const d2 = Math.hypot(W.x - x, W.y - top, W.z - z)
                        if (d2 < b2) { b2 = d2; T = new THREE.Vector3(x, top, z) }
                    }
                }
                best = b2
            }
        }
    }
    // a snowboarder reaches the nose by DROPPING the shoulder (the feet are
    // welded, so the scapula slides toward the band); the named-grab torso
    // sits ~0.1-0.25 m short of the band at plain extension, within a capped
    // slide. Aim-only stops short at ~0.35. Rebased from the posed shoulder
    // every frame so the slide can never accumulate.
    const D0 = T.distanceTo(S)
    if (D0 > maxR - 0.02) {
        const drop = Math.min(0.24, D0 - maxR + 0.12)
        if (drop > 1e-3) {
            const dest = roll.localToWorld(T.clone().sub(S).normalize().multiplyScalar(drop).add(S))
            const origin = roll.localToWorld(S.clone())
            ua.position.copy(ua.userData.grabBase).add(uparDelta(ua, dest, origin))
            root.updateMatrixWorld(true)
            S = rp(ua); E = rp(la); W = rp(wr)
        }
    }
    if (T.distanceTo(S) > maxR) T.sub(S).normalize().multiplyScalar(maxR).add(S)
    for (let i = 0; i < 8; i++) {
        W.copy(T)
        E.copy(E).sub(W).normalize().multiplyScalar(l2).add(W)
        E.copy(E).sub(S).normalize().multiplyScalar(l1).add(S)
        W.copy(W).sub(E).normalize().multiplyScalar(l2).add(E)
    }
    // bone quaternions live in the bone's PARENT space, and the solved chain
    // lives in ROLL space — both conversions are required before any
    // worldToLocal. Feeding roll-space points straight into worldToLocal mixed
    // them with true-world bones 100+ m down the mountain: the direction
    // vectors collapsed to ~parallel, the fold guards read "nothing to do", and
    // Salis (the mirrored cross, whose span closes entirely at the elbow) froze
    // 0.41 m off the band (#980). Other poses hid the error in their shoulder
    // term, which is why only the mirror exposed it.
    const upar = ua.parent
    const Sp = upar.worldToLocal(roll.localToWorld(S.clone()))
    const E0p = upar.worldToLocal(la.getWorldPosition(new THREE.Vector3()))
    const Ep = upar.worldToLocal(roll.localToWorld(E))
    const d0 = tmpV.copy(E0p).sub(Sp).normalize()
    const d1 = tmpV2.copy(Ep).sub(Sp).normalize()
    if (d0.dot(d1) <= 0.99995) {
        tmpQ.setFromUnitVectors(d0, d1)
        ua.quaternion.premultiply(tmpQ)
        root.updateMatrixWorld(true)
    }
    const par = la.parent
    const E2 = par.worldToLocal(roll.localToWorld(E.clone()))
    const W2 = par.worldToLocal(wr.getWorldPosition(new THREE.Vector3()))
    const T2 = par.worldToLocal(roll.localToWorld(T))
    const a0 = tmpV.copy(W2).sub(E2).normalize()
    const a1 = tmpV2.copy(T2).sub(E2).normalize()
    if (a0.dot(a1) > 0.99995) return
    tmpQ.setFromUnitVectors(a0, a1)
    la.quaternion.premultiply(tmpQ)
}

function uparDelta(ua, dest, origin) {
    const p = ua.parent
    return p.worldToLocal(dest).sub(p.worldToLocal(origin))
}

// #971: rotate a bone by a roll-space axis/angle, expressed in the bone's
// parent space so the pivot sits where the roll-space math placed it.
// The back-cross grabs bend the spine, not just the scapula, so the swing
// must be a real torso rotation about the spine origin — a translation would
// drag the hips and break the boot weld.
function flexBoneInRoll(roll, node, fromV, toV, ang) {
    const ax = new THREE.Vector3().crossVectors(fromV, toV)
    if (ax.lengthSq() < 1e-9 || Math.abs(ang) < 1e-4) return
    ax.normalize()
    const qRoll = new THREE.Quaternion().setFromAxisAngle(ax, ang)
    const rw = roll.getWorldQuaternion(new THREE.Quaternion())
    const qw = new THREE.Quaternion().copy(rw).multiply(qRoll).multiply(rw.clone().invert())
    const pw = node.parent.getWorldQuaternion(new THREE.Quaternion())
    node.quaternion.premultiply(pw.clone().invert().multiply(qw).multiply(pw))
}

function blendHero(hero, pose, tick) {
    if (hero.pose !== pose) { hero.pose = pose; hero.cur = {} }
    let t = hero.targets[pose]
    if (pose === 'stand' && hero.idleRing) {
        const ring = hero.idleRing
        t = ring.frames[Math.floor(((tick / 60) % ring.duration) / ring.duration * ring.n) % ring.n]
    }
    if (!t) return
    for (const name of Object.keys(t)) {
        const bone = hero.bones[name]
        if (!bone) continue
        const tgt = t[name]
        let c = hero.cur[name]
        if (!c) {
            c = hero.cur[name] = {
                p: bone.position.clone(),
                q: bone.quaternion.clone(),
            }
        }
        if (tgt.p) { tmpV.set(tgt.p[0], tgt.p[1], tgt.p[2]); bone.position.lerpVectors(c.p, tmpV, 0.32); c.p.copy(bone.position) }
        if (tgt.q) { tmpQ.set(tgt.q[0], tgt.q[1], tgt.q[2], tgt.q[3]); bone.quaternion.slerpQuaternions(c.q, tmpQ, 0.32); c.q.copy(bone.quaternion) }
    }
}

// #12191: the hero's trailing/settling element — a four-segment scarf chain
// (ART.md Rule 2: a distinct pose plus a trailing element that carries motion).
// seg0 is parked on the chest every frame; the chain trails back along -x with
// a flutter amplitude that scales with speed and a droop that settles the
// ribbon toward rest when the rider slows, so the silhouette reads even when
// the body itself is a few dozen pixels.
function makeScarf() {
    const mat = new THREE.MeshLambertMaterial({ color: 0xc23b4a })
    const group = new THREE.Group()
    const segs = []
    let parent = group
    for (let i = 0; i < 4; i++) {
        // #12189: the old ribbon was 1.8 cm thick and sub-pixel at chase
        // distance — the promised trailing element never read. ~5 cm / 20 cm
        // is a real scarf gauge and still a streak, not a sail.
        const len = 0.26 - i * 0.03
        const seg = new THREE.Group()
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.2 - i * 0.024), mat)
        m.position.x = -len / 2
        seg.add(m)
        seg.position.x = i === 0 ? 0 : -0.22
        parent.add(seg)
        segs.push(seg)
        parent = seg
    }
    return { group, segs }
}

function poseScarf(root, r, tick) {
    const s = root.userData.scarf
    const hero = root.userData.hero
    if (!s || !hero) return
    const chest = hero.bones.chest
    if (!chest) return
    root.updateMatrixWorld(true)
    chest.getWorldPosition(tmpV)
    root.userData.roll.worldToLocal(tmpV)
    tmpV.y += 0.22
    tmpV.x -= 0.06
    s.segs[0].position.copy(tmpV)
    const v = r.v || 0
    // flutter scales with speed; the droop settles the ribbon hanging at rest
    const amp = 0.16 + Math.min(0.55, v * 0.014)
    const droop = Math.max(0, 0.55 - v * 0.02)
    for (let i = 0; i < s.segs.length; i++) {
        s.segs[i].rotation.z = droop * (1 + i * 0.25) + Math.sin(tick * 0.09 - i * 0.8) * amp * 0.5
        s.segs[i].rotation.y = Math.cos(tick * 0.07 - i * 0.65) * amp * 0.45
    }
}

// pose a rig from sim state — crouch, grab, tumble, tilt
export function poseRider(root, r, tick, override) {
    const { roll, armR, legs, hero } = root.userData
    const pose = heroPose(r, override)
    poseScarf(root, r, tick)
    if (r.tumble > 0) {
        // #12191: the bail used to spin the roll about the FOOT origin at
        // g.tick * 0.6 rad/tick — 36 rad/s around an ankle pivot strobed the
        // rider into a green ball with the deck windmilling out of it. The
        // tumble now somersaults about the travel axis (z, the #904 flip axis)
        // at ~1.8 rev/s, with a slow deck-axis wobble and twist, and the pivot
        // compensation t = COM - R*COM keeps the spin orbiting the assembly's
        // centre of mass: body and board stay one mass through the fall. At
        // el = 0 the compensation is exactly zero, so entry is pop-free.
        const el = 70 - r.tumble
        roll.rotation.z = -el * 0.19
        roll.rotation.x = Math.sin(el * 0.11) * 0.45
        roll.rotation.y = el * 0.05
        const com = 0.78
        tmpV.set(0, com, 0).applyEuler(roll.rotation)
        roll.position.set(-tmpV.x, com - tmpV.y, -tmpV.z)
        root.scale.y = 1
        if (hero) blendHero(hero, pose, tick)
        else { legs.scale.y = 1; armR.rotation.z = 2 }
        return
    }
    roll.position.multiplyScalar(0.7)
    if (r.air) {
        // #904 (Jon, phone): flips are FRONT/BACK somersaults. The board is built
        // long-axis = local x, up = +y, so the nose swings into the vertical
        // plane of travel about z — that is the somersault axis. (It used to ride
        // rotation.x, the deck's own long axis, which tipped the board left/right
        // and read as a roll, not a flip.)
        roll.rotation.z = (r.flip * Math.PI) / 180 * (r.flip < 0 ? -1 : 1) * -1
        roll.rotation.y = 0
        // #791 slice 12: the invert — the grabbed board rolls about its long
        // axis (x in rig space), nose past boot on positive (NIKE), tail over
        // on negative (SOLID). The hands hold the pose while the deck turns.
        roll.rotation.x = (r.invert * Math.PI) / 180
        root.scale.y = 1
        if (hero) blendHero(hero, pose, tick)
        else { armR.rotation.z = r.grab ? (r.grabKind === 0 || r.grabKind === 2 || r.grabKind === 5 ? 1.5 : 1.1) : 0.35; legs.scale.y = 0.9 }
        if (hero) weldBoots(root, hero)
        if (hero && REACH_ARM[pose]) solveGrabHand(root, hero, REACH_ARM[pose])
        return
    }
    const c = r.crouch ? 0.78 : r.tuck ? 0.66 : 1
    // #791: landing impact — the body compresses toward the deck for a beat
    // after touchdown, deeper the harder the drop (r.stomp/stompPow in sim).
    const stomp = !override && r.stomp > 0 ? Math.min(0.24, 0.05 + r.stompPow * 0.19) : 0
    // #904: a carve tips the deck onto its edge about the long axis (x); the
    // nose stays down the fall line. The somersault axis (z) rests at 0.
    roll.rotation.z = 0
    roll.rotation.y = 0
    // #3901: a manual rides nose-up about the same somersault axis (~22°, the
    // back-flip's opening quarter direction) — weight over the tail, nose off
    // the snow. The boot weld below follows the deck, so boots stay welded.
    if (r.manual) roll.rotation.z = -0.38
    roll.rotation.x = r.steerSm * 0.28
    root.scale.y = 1 - stomp
    if (hero) blendHero(hero, pose, tick)
    else {
        legs.scale.y = c * (1 - stomp)
        legs.position.y = 0.55 * c * (1 - stomp)
        armR.rotation.z = r.tuck ? 0.9 : 0.2
    }
    if (hero) weldBoots(root, hero)
    if (hero && REACH_ARM[pose]) solveGrabHand(root, hero, REACH_ARM[pose])
}

export function sprayField(lite) {
    const n = lite ? 90 : 220
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    const siz = new Float32Array(n)
    const alp = new Float32Array(n)
    for (let i = 0; i < n; i++) pos[i * 3 + 1] = -9999
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1))
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1))
    // #8935: the spray was one PointsMaterial at one uniform size — every flake
    // the same dot, drawn at full opacity until the frame it vanished, so a
    // landing read as discrete blobs. A small points pass carries per-particle
    // size and alpha instead: aSize in world units (randomized per spawn),
    // aAlpha the life curve the update loop writes. The attenuation keeps
    // PointsMaterial's own convention (the renderer feeds it size*pixelRatio *
    // cssHeight*0.5 == drawingBufferHeight*0.5), so aSize = 0.5 renders exactly
    // where the old size: 0.5 did; uScale rides that half-height from the
    // render loop. Tone-mapping/colorspace chunks keep the output pipeline
    // identical to the built-in materials. Counts stay: 90 LITE / 220 full.
    const mat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: makeSprite('255,255,255') }, uScale: { value: 320 } },
        vertexShader: `
            attribute float aSize;
            attribute float aAlpha;
            uniform float uScale;
            varying float vAlpha;
            void main() {
                vAlpha = aAlpha;
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = aSize * uScale / max(0.5, -mv.z);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `
            uniform sampler2D uMap;
            varying float vAlpha;
            void main() {
                float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
                if (a < 0.004) discard;
                gl_FragColor = vec4(1.0, 1.0, 1.0, a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    return { pts, pos, siz, alp, geo, n, head: 0 }
}
