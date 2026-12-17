// SSX art.js, part 1: themes, the pure view laws, the analytic snow/rock
// surface (surfaceInfo), its procedural textures, and the terrain ribbon +
// sparkle overlays. Ported top to bottom from src/games/SSX/art.js — keep the
// numbers and the order in step with it.

import Foundation
import CoreGraphics
import MiniThree
import RetroKit
#if canImport(SSXCore)
import SSXCore
#endif

typealias V3 = SIMD3<Double>

// wide grid: past the piste edge the slope keeps going, so the camera never
// sees the mesh end. Rows start behind the summit (the sim rides s<0).
let COLS: [Double] = [-26, -22, -19, -16, -13, -11, -9, -7, -5.5, -4.2, -3.2, -2.75, -2.2, -1.75, -1.3, -1.15, -1.05, -1.0, -0.5, 0, 0.5, 1.0, 1.05, 1.15, 1.3, 1.75, 2.2, 2.75, 3.2, 4.2, 5.5, 7, 9, 11, 13, 16, 19, 22, 26]
let ROW_BACK = -12

@inline(__always) func hash(_ n: Double) -> Double { let v = jsSin(n * 12.9898) * 43758.5453; return v - v.rounded(.down) }
#if canImport(SSXCore) // the app compiles both folders as one module: SSXCore's own smooth01 serves
@inline(__always) func smooth01(_ t: Double) -> Double { let u = max(0, min(1, t)); return u * u * (3 - 2 * u) }
#endif
@inline(__always) func clamp255(_ v: Double) -> Double { max(0, min(255, v)) }

public struct Theme {
    public let sky: Int, skyTop: Int, fog: Int, fogD: Double
    public let sun: Int, hemiSky: Int, hemiGround: Int
    let snowA: V3, snowB: V3, shadow: V3, edge: V3, rock: V3, rock2: V3, ice: V3, lane: V3
    let pipeWall: V3, pipeCope: V3, capSnow: V3, peak: V3, peakSun: V3, peakRock: V3
}

public let THEMES: [String: Theme] = [
    "day": Theme(sky: 0x8fc4f2, skyTop: 0x4a86c8, fog: 0xc9d9ec, fogD: 0.0009,
                 sun: 0xfff3d0, hemiSky: 0xbfd8f2, hemiGround: 0xdfe8f2,
                 snowA: V3(248, 250, 255), snowB: V3(186, 206, 236),
                 shadow: V3(150, 168, 212), edge: V3(70, 190, 240), rock: V3(42, 35, 31), rock2: V3(20, 17, 16),
                 ice: V3(105, 165, 230), lane: V3(97, 117, 173),
                 pipeWall: V3(70, 110, 180), pipeCope: V3(140, 225, 255),
                 capSnow: V3(252, 254, 255),
                 peak: V3(92, 102, 132), peakSun: V3(225, 232, 245), peakRock: V3(58, 64, 96)),
    "night": Theme(sky: 0x0a0c22, skyTop: 0x04051a, fog: 0x101436, fogD: 0.0016,
                   sun: 0x8090ff, hemiSky: 0x2a3070, hemiGround: 0x141838,
                   snowA: V3(96, 110, 190), snowB: V3(56, 64, 140),
                   shadow: V3(22, 28, 72), edge: V3(255, 60, 200), rock: V3(20, 14, 11), rock2: V3(8, 6, 5),
                   ice: V3(88, 138, 220), lane: V3(26, 48, 92),
                   pipeWall: V3(160, 190, 250), pipeCope: V3(215, 235, 255),
                   capSnow: V3(150, 160, 215),
                   peak: V3(30, 34, 78), peakSun: V3(56, 62, 120), peakRock: V3(18, 20, 48)),
    "dusk": Theme(sky: 0xff9a5c, skyTop: 0x6a4a9c, fog: 0xf2a878, fogD: 0.0012,
                  sun: 0xffd0a0, hemiSky: 0xffc8a0, hemiGround: 0xe0b0c0,
                  snowA: V3(255, 224, 214), snowB: V3(206, 156, 186),
                  shadow: V3(118, 88, 158), edge: V3(255, 90, 60), rock: V3(19, 10, 8), rock2: V3(7, 3, 4),
                  ice: V3(128, 148, 224), lane: V3(97, 117, 173),
                  pipeWall: V3(86, 108, 186), pipeCope: V3(140, 220, 250),
                  capSnow: V3(255, 238, 228),
                  peak: V3(128, 76, 92), peakSun: V3(255, 200, 170), peakRock: V3(76, 46, 66)),
]
func themeOf(_ c: Course) -> Theme { THEMES[c.theme] ?? THEMES["day"]! }

// #665: sun/moon sits in the chase-cam's upper third, anchored to the rider's heading
public let SUN: [String: (az: Double, el: Double)] = ["day": (-0.52, 0.3), "night": (-0.52, 0.3), "dusk": (-0.6, 0.2)]

public enum GROOVE {
    public static let color: [Float] = [0.05, 0.07, 0.13], lipColor: [Float] = [0.38, 0.46, 0.68]
    public static let alpha = 0.66, lipAlpha = 0.30
}
let TRACK_DARKEN = 0.12
enum SASTRUGI { static let base = 0.03, open = 0.075, loose = 0.12, tight = 0.22 }
enum CREVASSE {
    static let wallT = 0.52, floorT = 0.20, lipBoost = 1.6, lipIn = 0.10, lipOut = 0.16
    static let deep = V3(26, 48, 92)
}

// #911: the speed-streak intensity law
public func speedStreakK(_ kmh: Double, _ boost: Bool, _ inChute: Bool) -> Double {
    max(0, (kmh - 90) / 35) + (boost ? 0.55 : 0) + (inChute ? 0.85 : 0)
}

// #685: which riders throw spray
public func cpuSprayCount(_ r: Rider) -> Int {
    if r.air || r.tumble > 0 || r.v <= 8 { return 0 }
    if abs(r.steerSm) < 0.45 { return 0 }
    return 1 + min(1, Int(((r.v - 8) / 10).rounded(.down)))
}

// #685: landing voice splits crust vs powder
public func landingSound(_ grad: Double, _ v: Double) -> (crust: Bool, dur: Double, vol: Double, swish: (Double, Double)?) {
    grad > 0.34 ? (true, 0.05, 0.11 + min(0.04, v * 0.0015), (1500, 520)) : (false, 0.09, 0.075 + min(0.03, v * 0.001), nil)
}

// #791 slice 7: the carve reads the snow under the board
public func carveVoice(_ grad: Double, _ v: Double, _ s: Double) -> (dur: Double, vol: Double, cutoff: Double) {
    let icy = smooth01((grad - 0.18) * 3.5)
    return (0.12 - icy * 0.05, min(0.1, 0.02 + s * 0.028 + v * 0.0012 + icy * 0.014), 650 + v * 40 + s * 350 + icy * 900)
}

// #780: the heat opens STANDING ON TOP OF THE MOUNTAIN
public enum START_VISTA { public static let back = 30.0, up = 13.0, look = 70.0, fov = 80.0, drift = 0.5, drop = 6.0 }

public let MUSIC_TRACKS = ["day": "ssxDay", "night": "ssxNight", "dusk": "ssxDusk"]
public let MUSIC_STEP = ["ssxDay": 0.115, "ssxNight": 0.13, "ssxDusk": 0.145]

// #685: skyline shards on the high rock rim — pure placement data
struct RimJag { let s, x, h, w, rot: Double }
func rimJagPlan(_ course: Course, info: (Double, Double) -> SurfaceInfo) -> [RimJag] {
    var out: [RimJag] = []
    var s = 80.0
    while s < Double(course.N) * DS - 60 {
        for x in [4.5, 5.5, 6.5, -4.5, -5.5, -6.5] {
            let inf = info(s, x)
            if inf.above > 10 && inf.rockT > 0.5 && inf.crest > 0.4 {
                let h = hash(s * 0.37 + x * 7.1)
                out.append(RimJag(s: s, x: x, h: 0.5 + h * 1.8, w: 0.6 + hash(s * 0.11 + x * 3.3) * 1.2, rot: h * .pi))
                if out.count >= 240 { return out }
            }
        }
        s += DS * 3
    }
    return out
}

// ---- real surfaces (#669) ---------------------------------------------------
@inline(__always) func nat(_ c: Course, _ s: Double, _ x: Double) -> Double { terrainY(c, s, x) - featureLift(c, s, x) }

/// slope magnitude in world m/m on the NATURAL surface (lateral x-units are 9 m)
public func slopeAt(_ c: Course, _ s: Double, _ x: Double) -> Double {
    let gy = (nat(c, s + 3, x) - nat(c, s - 3, x)) / 6
    let gx = (nat(c, s, x + 0.05) - nat(c, s, x - 0.05)) / 0.1 / 9
    return (gy * gy + gx * gx).squareRoot()
}

func cragBands(_ s: Double, _ x: Double) -> Double {
    let fold = 0.9 * sin(s * 0.017 + x * 0.9 + 2.0) + 0.45 * sin(s * 0.031 - x * 0.4)
    let b = fold + 0.55 * sin(s * 0.23 + x * 1.3 + fold * 2)
    return smooth01((b - 0.1) * 2.2)
}
func fracture(_ s: Double, _ x: Double) -> Double { hash((s / 10.3).rounded(.down) * 31.7 + (x * 1.7).rounded(.down) * 7.9 + 3.1) }
func bedding(_ y: Double, _ s: Double, _ x: Double) -> Double {
    let fold = 0.8 * sin(s * 0.017 + x * 1.3)
    return smooth01(abs(sin(y * 0.9 + fold)) * 2.6) * 0.8 + 0.2 * abs(sin(y * 3.3 + fold * 2.3))
}
func rockStrata(_ s: Double, _ x: Double) -> Double {
    let fold = 0.9 * sin(s * 0.017 + x * 0.9 + 2.0)
    return 0.5 + 0.5 * sin(s * 0.34 + x * 0.62 + fold * 2.4)
}

struct SurfaceInfo { var rgb: V3; var rockT, rawRock, relax, grad, crest, hollow, above, litFace, iceT: Double }

/// Everything the surface look needs at one point: base colour plus the blend
/// values the sparkle layer reads.
func surfaceInfo(_ c: Course, _ s: Double, _ x: Double) -> SurfaceInfo {
    let T = themeOf(c)
    let a = abs(x)
    let y = terrainY(c, s, x)
    let lift = featureLift(c, s, x)
    let n0 = y - lift
    let above = n0 - nat(c, s, 0)
    let lap = (nat(c, s - 3, x) + nat(c, s + 3, x) + nat(c, s, x - 0.4) + nat(c, s, x + 0.4)) / 4 - n0
    let hollow = smooth01(lap * 2.4)
    let crest = smooth01(-lap * 2.4)
    let grain = 0.5 + 0.5 * sin(s * 0.09 + x * 1.9) * sin(s * 0.041 - x * 0.7 + 2.0)
    let t = max(0, min(1, 0.55 * grain + 0.24 * smooth01(a / 3)))
    var rgb = T.snowA + (T.snowB - T.snowA) * t
    let sh = 0.05 + 0.7 * hollow
    rgb = rgb * (1 - sh) + T.shadow * sh * V3(1, 1, 1 + 0.12 * hollow)
    rgb = rgb * ((1 - 0.20 * hollow) * (1 + 0.18 * crest))
    let grad = slopeAt(c, s, x)
    let flatK = 1 - smooth01((grad - SASTRUGI.loose) / SASTRUGI.tight)
    let rip = sin(s * 0.3 + x * 0.5 + c.rollPhase) + 0.5 * sin(s * 0.62 - x * 0.22 + 1.3)
    rgb = rgb * (1 + (SASTRUGI.base + (SASTRUGI.open - SASTRUGI.base) * flatK) * rip)
    let bx = sin(x * 2.7 + s * 0.11) * cos(s * 0.61 + x * 0.6 + c.rollPhase * 1.7)
    let bz = cos(x * 2.7 + s * 0.11) * sin(s * 0.61 + x * 0.6 + c.rollPhase * 1.7)
    let lump = bx * 0.55 + bz * 0.45
    rgb = rgb * (1 + 0.03 * lump) + V3(repeating: lump < 0 ? T.shadow.x * 0.012 * -lump : 0)
    // #6363 drift field
    let dw = sin(s * 0.075 + x * 0.8 + sin(x * 0.13 - s * 0.02) * 1.6)
    let dw2 = sin(s * 0.047 - x * 0.5)
    let drift = -0.12 * pow(max(0, -dw), 1.4) - 0.05 * max(0, -dw2) + 0.035 * pow(max(0, dw), 1.2) + 0.015 * max(0, dw2)
    let dd = T.shadow.z - 0.55 * (T.shadow.z - T.shadow.x)
    if drift < 0 { rgb = rgb + (V3(T.shadow.x, T.shadow.y, dd) - rgb) * -drift }
    else { rgb = rgb * (1 + drift) }

    // ---- snow vs rock ----
    let gx = (nat(c, s, x + 0.05) - nat(c, s, x - 0.05)) / 0.9
    let litFace = smooth01((-gx - 0.04) / 0.28)
    let slopeRock = smooth01((grad - 0.28) / 0.3)
    let crag = cragBands(s, x)
    let cragRaw = smooth01((above - 2.4) / 5.5) * crag
    var rawRock = max(slopeRock, cragRaw)
    var relax = 0.8 * smooth01((0.45 - grad) / 0.3)
    relax *= 1 - 0.55 * smooth01((above - 2) / 6)
    let oc = outcropAt(c, s)
    let sgn = x > 0 ? 1 : x < 0 ? -1 : 0
    let ocBand = oc.side != 0 && sgn == oc.side ? oc.w * smooth01((a - 1.6) / 0.5) : 0
    if ocBand > 0 {
        rawRock = max(rawRock, ocBand * (0.62 + 0.38 * crag))
        relax *= 1 - 0.9 * ocBand
    }
    var rockT = rawRock * (1 - relax) * smooth01((a - 1.5) / 0.45)
    let capT = smooth01((above - 13) / 7) * (0.35 + 0.65 * crest) * (1 - smooth01((grad - 0.42) / 0.25))
    rockT *= 1 - 0.9 * capT
    if a < 1.05 {
        let tc = sin(s * 0.011) * 0.35 + sin(s * 0.004 + 1.3) * 0.25
        let track = smooth01(1 - abs(x - tc) / 0.55)
        rgb = rgb * (1 - track * TRACK_DARKEN) + T.snowB * (0.8 * track * TRACK_DARKEN)
        if a > 0.86 {
            let u = min(1, (a - 0.86) / 0.49)
            let sn = sin(.pi * u)
            let edgeT = 0.55 * sn * sn
            if edgeT > 0 { rgb = rgb + (T.edge - rgb) * edgeT }
        }
        rockT = min(rockT, smooth01((grad - 0.5) / 0.4))
    }
    if rockT > 0 {
        let band = (0.66 + 0.42 * bedding(y, s, x) + 0.26 * (fracture(s, x) - 0.5)) * (0.85 + 0.28 * crag) * (0.74 + 0.46 * rockStrata(s, x))
        let rk = (T.rock * (1 - slopeRock) + T.rock2 * slopeRock) * (band * (0.72 + 0.56 * litFace))
        rgb = rgb * (1 - rockT) + rk * rockT
    }
    if capT > 0 { rgb = rgb * (1 - capT * 0.55) + T.capSnow * (capT * 0.55) }
    // #911: crevasse interiors read as ice
    var iceT = 0.0
    if gapAt(c, s) != nil {
        let fall = 1 - smooth01((a - 1.0) / 0.4)
        if fall > 0.02 {
            let depthT = min(1, max(0, -lift) / GAP_DEPTH)
            let wallT = smooth01((a - 1.0) / 0.12) * (1 - smooth01((a - 1.32) / 0.1))
            let it = (CREVASSE.wallT * wallT + 0.12 * fall) * (0.7 + 0.3 * depthT)
            rgb = rgb * (1 - it) + T.ice * it
            let df = CREVASSE.floorT * depthT * (1 - wallT)
            rgb = rgb * (1 - df) + CREVASSE.deep * df
            iceT = max(it, df)
        }
        let lipT = (1 - smooth01((a - GAP_X) / CREVASSE.lipOut)) * smooth01((a - 1.02) / CREVASSE.lipIn)
        if lipT > 0.01 {
            rgb = rgb * (1 + CREVASSE.lipBoost * lipT)
            iceT = max(iceT, lipT)
        }
    }
    // #911: the express trough's packed lane
    let chT = chuteAt(c, s, x)
    if chT > 0.01 {
        let lane = 0.42 * chT
        rgb = rgb * (1 - lane) + T.lane * lane
    }
    // #7846: halfpipe identity — waxed wall band + coping strip
    for p in c.pipes {
        let i = s / DS
        if i < Double(p.i0 - 1) || i > Double(p.i1 + 1) { continue }
        let tt = max(0, min(1, (i - Double(p.i0)) / Double(p.i1 - p.i0)))
        let wall = max(0, min(1, (a - 0.35) / 0.65))
        let fade = 1 - smooth01((a - 1.4) / 1.2)
        if wall <= 0.04 || fade <= 0.04 { continue }
        let span = sin(.pi * tt)
        let waxT = 0.42 * wall * fade * (0.35 + 0.65 * span)
        rgb = rgb * (1 - waxT) + T.pipeWall * waxT
        let copeT = smooth01((wall - 0.75) / 0.25) * smooth01((fade - 0.55) / 0.4) * smooth01((span - 0.45) / 0.55)
        if copeT > 0.02 { rgb = rgb * (1 - copeT) + T.pipeCope * copeT }
    }
    if lift > 0.3 {
        let k = 1 + 0.15 * smooth01((lift - 0.3) / 2)
        rgb = V3(min(255, rgb.x * k), min(255, rgb.y * k), min(255, rgb.z * k))
    } else if lift < -0.3 { rgb = rgb * (1 + max(-0.62, lift * 0.055)) }
    rgb = V3(clamp255(rgb.x), clamp255(rgb.y), clamp255(rgb.z))
    return SurfaceInfo(rgb: rgb, rockT: rockT, rawRock: rawRock, relax: relax, grad: grad, crest: crest, hollow: hollow, above: above, litFace: litFace, iceT: iceT)
}

// ---- procedural surface detail (#669) -----------------------------------------
let SURF_TILE = 4.0

func lcg(_ seed: UInt32) -> () -> Double {
    var s = seed
    return { s = s &* 1664525 &+ 1013904223; return Double(s) / 4294967296 }
}

nonisolated(unsafe) private var detailCache: [String: Texture] = [:]
func detailTexture(_ theme: String) -> Texture {
    if let t = detailCache[theme] { return t }
    let night = theme == "night"
    let g = Canvas2D(256, 256)
    g.fillRect(0, 0, 256, 256, night ? Canvas2D.hex(0xc8cce8) : Canvas2D.hex(0xf7f9fc))
    // wind cords: soft dark troughs with lit crests
    let rnd = lcg(7717)
    let n = 4
    for i in 0..<n {
        let y = (Double(i) + 0.5) * (256 / Double(n))
        let cy = 1 + (rnd() * 3).rounded(.down)
        let ph = rnd() * .pi * 2
        let amp = 4 + rnd() * 3
        for (style, lift) in [(Canvas2D.rgba(96, 108, 140, 0.24), 0.0), (Canvas2D.rgba(255, 255, 255, 0.30), -2.5)] {
            var pts: [(Double, Double)] = []
            var px = 0.0
            while px <= 256 { pts.append((px, y + lift + amp * sin((px / 256) * .pi * 2 * cy + ph))); px += 4 }
            g.stroke(pts, style, width: lift == 0 ? 5 : 2.6)
        }
    }
    // crust: a few branching crack lines
    let crack = night ? Canvas2D.rgba(14, 18, 52, 0.42) : Canvas2D.rgba(96, 104, 126, 0.26)
    for _ in 0..<3 {
        var px = rnd() * 256, py = rnd() * 256
        var dir = rnd() * .pi * 2
        var pts = [(px, py)]
        let steps = 3 + Int((rnd() * 4).rounded(.down))
        for _ in 0..<steps {
            let sgn = rnd() < 0.5 ? -1.0 : 1.0
            dir += sgn * (0.9 + rnd() * 0.9)
            px += cos(dir) * (4 + rnd() * 6)
            py += sin(dir) * (4 + rnd() * 6)
            pts.append((px, py))
        }
        g.stroke(pts, crack, width: 1.1)
    }
    // grit + firn speckle
    for _ in 0..<420 {
        let c = rnd() < 0.5 ? Canvas2D.rgba(140, 148, 176, 0.20) : Canvas2D.rgba(255, 255, 255, 0.26)
        let x = rnd() * 256, y = rnd() * 256
        g.fillRect(x, y, 1, 1, c)
    }
    let tex = g.texture()
    tex.colorSpace = .srgb
    tex.wrapS = .repeat_; tex.wrapT = .repeat_
    detailCache[theme] = tex
    return tex
}

public struct SparklePulse { public let seed: UInt32; public let base, amp, rate, slow, slowRate, phase: Double }
public let SPARKLE_PULSE = [
    SparklePulse(seed: 9901, base: 0.5, amp: 0.32, rate: 0.11, slow: 0.14, slowRate: 0.037, phase: 0),
    SparklePulse(seed: 5273, base: 0.42, amp: 0.24, rate: 0.071, slow: 0.18, slowRate: 0.053, phase: 2.1),
]
nonisolated(unsafe) private var sparkleCache: [String: Texture] = [:]
func sparkleTexture(_ theme: String, _ layer: Int) -> Texture {
    let key = "\(theme)|\(layer)"
    if let t = sparkleCache[key] { return t }
    let P = SPARKLE_PULSE[layer]
    let night = theme == "night"
    let g = Canvas2D(128, 128)
    let rnd = lcg(P.seed)
    let n = layer != 0 ? (night ? 10 : 16) : night ? 18 : 32
    for _ in 0..<n {
        let px = rnd() * 128, py = rnd() * 128
        let r = (layer != 0 ? 0.7 : 0.5) + rnd() * (layer != 0 ? 1.5 : 0.9)
        let R = r * 1.7
        g.radial(px, py, 0.05, R, [(0, Canvas2D.rgba(255, 255, 255, night ? 0.55 : 0.9)), (0.45, Canvas2D.rgba(255, 255, 255, 0.35)), (1, Canvas2D.rgba(255, 255, 255, 0))],
                 clip: CGRect(x: px - R, y: py - R, width: R * 2, height: R * 2))
    }
    let tex = g.texture()
    tex.colorSpace = .srgb
    tex.wrapS = .repeat_; tex.wrapT = .repeat_
    sparkleCache[key] = tex
    return tex
}

/// The terrain grid, sampled once: positions, colours and the surface blend
/// values (the sparkle masks and the rim jags read the same samples).
final class TerrainGrid {
    let course: Course
    let rows: [Double]
    var infos: [SurfaceInfo] = []
    init(_ course: Course) {
        self.course = course
        rows = (ROW_BACK..<course.N).map { Double($0) * 4 }
        infos.reserveCapacity(rows.count * COLS.count)
        for s in rows { for x in COLS { infos.append(surfaceInfo(course, s, x)) } }
    }
}

func buildTerrain(_ grid: TerrainGrid) -> Mesh {
    let course = grid.course
    let nr = grid.rows.count, nc = COLS.count
    var pos = [Float](repeating: 0, count: nr * nc * 3)
    var col = [Float](repeating: 0, count: nr * nc * 3)
    var uv = [Float](repeating: 0, count: nr * nc * 2)
    var idx: [UInt32] = []
    idx.reserveCapacity((nr - 1) * (nc - 1) * 6)
    for (ri, s) in grid.rows.enumerated() {
        for (ci, x) in COLS.enumerated() {
            let p = slopePos(course, s, x)
            let o = (ri * nc + ci) * 3
            pos[o] = Float(p.x); pos[o + 1] = Float(p.y); pos[o + 2] = Float(p.z)
            let rgb = grid.infos[ri * nc + ci].rgb
            col[o] = Float(rgb.x / 255); col[o + 1] = Float(rgb.y / 255); col[o + 2] = Float(rgb.z / 255)
            let u = (ri * nc + ci) * 2
            uv[u] = Float((x * 9) / SURF_TILE)
            uv[u + 1] = Float(s / SURF_TILE)
        }
    }
    for ri in 0..<(nr - 1) {
        for ci in 0..<(nc - 1) {
            let a = UInt32(ri * nc + ci), b = a + 1, c2 = a + UInt32(nc), d = c2 + 1
            idx += [a, b, c2, b, d, c2]
        }
    }
    let geo = BufferGeometry()
    geo.setAttribute("position", BufferAttribute(pos, 3))
    geo.setAttribute("color", BufferAttribute(col, 3))
    geo.setAttribute("uv", BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    let m = MeshLambertMaterial(map: detailTexture(course.theme))
    m.vertexColors = true
    m.emissive = Color(0x1c222c)
    return Mesh(geo, m)
}

/// Twinkle mask: sparkle dots only on flat, sunlit, snowy ground
func sparkleMask(_ c: Course, _ inf: SurfaceInfo, _ s: Double, _ x: Double, _ layer: Int) -> Double {
    let flat = 1 - smooth01(inf.grad / 0.3)
    let rockKill = 1 - smooth01((inf.rockT - 0.08) / 0.3)
    let iceKill = 1 - min(1, inf.iceT * 2.5)
    let cell = hash((s / 1.7).rounded(.down) * 17.3 + (x * 2.3).rounded(.down) * 5.7 + 9.2 + Double(layer) * 13.7)
    let patch = smooth01((cell - 0.55) / 0.3)
    let theme = c.theme == "night" ? 0.5 : c.theme == "dusk" ? 0.8 : 1
    let damp = layer != 0 ? 0.7 : 1
    return (1 - inf.rockT) * rockKill * flat * iceKill * (0.55 + 0.45 * inf.crest) * patch * theme * damp
}

func buildSparkles(_ grid: TerrainGrid, _ geo: BufferGeometry, _ layer: Int) -> Mesh {
    let course = grid.course
    let nc = COLS.count
    var col = [Float](repeating: 0, count: grid.rows.count * nc * 3)
    for (ri, s) in grid.rows.enumerated() {
        for (ci, x) in COLS.enumerated() {
            let m = sparkleMask(course, grid.infos[ri * nc + ci], s, x, layer)
            let o = (ri * nc + ci) * 3
            col[o] = Float(m); col[o + 1] = Float(m); col[o + 2] = Float(min(1, m * 1.15))
        }
    }
    let sg = BufferGeometry()
    sg.setAttribute("position", geo.attributes["position"]!)
    // #6911: the sparkle uv rides a ~16 m tile so the dots read at chase distance
    sg.setAttribute("uv", BufferAttribute(geo.attributes["uv"]!.array.map { $0 * 0.25 }, 2))
    sg.setAttribute("color", BufferAttribute(col, 3))
    sg.setIndex(geo.index!)
    let P = SPARKLE_PULSE[layer]
    let m = MeshBasicMaterial(map: sparkleTexture(course.theme, layer), transparent: true, opacity: P.base, depthWrite: false, blending: .additive)
    m.vertexColors = true
    m.polygonOffset = true; m.polygonOffsetFactor = Double(-3 - layer); m.polygonOffsetUnits = Double(-3 - layer)
    let mesh = Mesh(sg, m)
    mesh.frustumCulled = false
    return mesh
}
