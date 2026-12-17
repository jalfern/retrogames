// SSX art.js, part 2: rails, scenery (placeholder primitives + the shelf
// GLBs that replace them), rim jags, the summit horizon (sky dome, sun, peaks
// ring), the cloud sea, and the wind/crowd decor life. Ported from
// src/games/SSX/art.js — keep the numbers and the creation order in step.

import Foundation
import CoreGraphics
import MiniThree
import RetroKit
#if canImport(SSXCore)
import SSXCore
#endif

/// The world is long (2-4 km) and MiniThree draws every visible object, so the
/// per-segment props are filed into chunk groups by slope distance; the stage
/// hides the chunks far behind the pack or past the camera's far plane.
final class Chunked {
    static let span = 120.0
    let group = Group()
    private var chunks: [Int: Group] = [:]
    private(set) var ranges: [(s0: Double, group: Group)] = []
    func at(_ s: Double) -> Group {
        let k = Int((s / Chunked.span).rounded(.down))
        if let g = chunks[k] { return g }
        let g = Group()
        chunks[k] = g
        ranges.append((Double(k) * Chunked.span, g))
        group.add(g)
        return g
    }
    /// show only the chunks overlapping [lo, hi] metres of slope
    func show(_ lo: Double, _ hi: Double) {
        for r in ranges { r.group.visible = r.s0 + Chunked.span >= lo && r.s0 <= hi }
    }
}

func buildRails(_ course: Course) -> Chunked {
    let g = Chunked()
    let glow = course.theme == "night" ? 0xff40c0 : course.theme == "dusk" ? 0xffa040 : 0x60d0ff
    let mat = MeshBasicMaterial(color: Color(glow))
    let postMat = MeshLambertMaterial(color: Color(0x394048))
    let postGeo = BoxGeometry(0.12, 0.6, 0.12)
    for rl in course.rails {
        for i in rl.i0...rl.i1 {
            let p0 = slopePos(course, Double(i) * 4, rl.x)
            let p1 = slopePos(course, Double(i) * 4 + 4, rl.x)
            let mid = Vector3((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 + 0.55, (p0.z + p1.z) / 2)
            let len = mid.distanceTo(Vector3(p0.x, p0.y + 0.55, p0.z))
            let bar = Mesh(BoxGeometry(0.14, 0.14, len + 0.4), mat)
            bar.position = mid
            bar.lookAt(p1.x, p1.y + 0.55, p1.z)
            let post = Mesh(postGeo, postMat)
            post.position.set(p0.x, p0.y + 0.3, p0.z)
            g.at(Double(i) * 4).add(bar, post)
        }
    }
    return g
}

// #975: the placeholder vocabulary — plan ids that get a primitive until their shelf GLB lands
func isPhTree(_ id: String) -> Bool { id.hasPrefix("tree") }
func isPhRock(_ id: String) -> Bool { id.hasPrefix("rock") || id.hasPrefix("boulder") }

/// buildScenery: a primitive for every tree/rock plan entry whose shelf model
/// is not in `loaded` (primitivesToKeep), plus the night city's poles and blocks.
func buildScenery(_ course: Course, plan: [Prop], loaded: Set<String>) -> Chunked {
    let g = Chunked()
    let treeMat = MeshLambertMaterial(color: Color(course.theme == "night" ? 0x1c2a44 : 0x2c6a3a))
    let trunkMat = MeshLambertMaterial(color: Color(0x5a3d24))
    let rockMat = MeshLambertMaterial(color: Color(course.theme == "night" ? 0x2c3054 : 0x8a8f9c))
    let trunkGeo = CylinderGeometry(0.16, 0.22, 1.2, 6), canopyGeo = ConeGeometry(1.1, 3.4, 7), rockGeo = DodecahedronGeometry(0.75)
    for e in plan {
        let tree = isPhTree(e.id)
        if !tree && !isPhRock(e.id) { continue }
        if loaded.contains(e.id) { continue }
        let p = slopePos(course, e.s, e.x)
        let tint = e.tint ?? 1
        if tree {
            let bark = tint < 1 ? MeshLambertMaterial(color: trunkMat.color * tint) : trunkMat
            let leaf = tint < 1 ? MeshLambertMaterial(color: treeMat.color * tint) : treeMat
            let trunk = Mesh(trunkGeo, bark)
            trunk.position.set(p.x, p.y + 0.6 * e.scale, p.z)
            trunk.scale.setScalar(e.scale)
            let canopy = Mesh(canopyGeo, leaf)
            canopy.position.set(p.x, p.y + 2.6 * e.scale, p.z)
            canopy.scale.setScalar(e.scale)
            canopy.rotation.y = e.rot
            g.at(e.s).add(trunk, canopy)
        } else {
            let stone = tint < 1 ? MeshLambertMaterial(color: rockMat.color * tint) : rockMat
            let rock = Mesh(rockGeo, stone)
            rock.position.set(p.x, p.y + 0.45 * e.scale, p.z)
            rock.scale.setScalar(e.scale)
            rock.rotation.y = e.rot
            g.at(e.s).add(rock)
        }
    }
    if course.theme == "night" {
        let neon = [0xff3ca0, 0x3ce0ff, 0xffe03c, 0x8aff5e]
        let bMat = neon.map { MeshBasicMaterial(color: Color($0)) }
        let poleGeo = BoxGeometry(0.18, 3.2, 0.18), bulbGeo = SphereGeometry(0.28, 8, 6)
        let poleMat = MeshLambertMaterial(color: Color(0x20243c)), bldMat = MeshLambertMaterial(color: Color(0x161a38))
        var i = 4
        while i < course.N - 2 {
            let side = (i % 14 == 4) ? 1.0 : -1.0
            let p = slopePos(course, Double(i) * 4, side * 2.5)
            let pole = Mesh(poleGeo, poleMat)
            pole.position.set(p.x, p.y + 1.6, p.z)
            let bulb = Mesh(bulbGeo, bMat[(i / 7) % 4])
            bulb.position.set(p.x, p.y + 3.3, p.z)
            let ch = g.at(Double(i) * 4)
            ch.add(pole, bulb)
            if i % 21 == 4 {
                let fi = Double(i)
                let bp = slopePos(course, fi * 4, side * (3.6 + hash(fi) * 1.4))
                let bld = Mesh(BoxGeometry(3 + hash(fi * 3) * 3, 8 + hash(fi * 5) * 14, 3), bldMat)
                bld.position.set(bp.x, bp.y + 7, bp.z)
                bld.rotation.y = -bp.th
                let sign = Mesh(BoxGeometry(2.4, 0.5, 0.2), bMat[(i / 21) % 4])
                sign.position.set(bp.x, bp.y + 12 + hash(fi * 7) * 6, bp.z)
                sign.rotation.y = -bp.th
                ch.add(bld, sign)
            }
            i += 7
        }
    }
    return g
}

func hex3(_ v: V3) -> Int { (Int(v.x) << 16) | (Int(v.y) << 8) | Int(v.z) }

// #685: skyline shards on the high rock rim (visual only)
func buildRimJags(_ course: Course, _ plan: [RimJag]) -> Chunked {
    let g = Chunked()
    let T = themeOf(course)
    let mat = MeshLambertMaterial(color: Color(hex3(T.rock)))
    let capMat = MeshLambertMaterial(color: Color(hex3(T.capSnow)))
    for jg in plan {
        let p = slopePos(course, jg.s, jg.x)
        let m = Mesh(ConeGeometry(jg.w * 0.5, jg.h, 4), mat)
        m.position.set(p.x, p.y + jg.h * 0.34, p.z)
        m.rotation = Euler(hash(jg.s * 0.13) * 0.5 - 0.25, jg.rot, hash(jg.x * 3.1) * 0.5 - 0.25)
        g.at(jg.s).add(m)
        if jg.h > 1.6 {
            let cap = Mesh(ConeGeometry(jg.w * 0.22, jg.h * 0.34, 4), capMat)
            cap.position.y = jg.h * 0.33
            m.add(cap)
        }
    }
    return g
}

// ---- peaks ring: pure data -------------------------------------------------
struct PeakDef { let ang, dist, h, rad, tip: Double; let segs: Int; let sx, sz: Double; let cap, lit: Bool }
func peaksRing() -> [PeakDef] {
    (0..<16).map { k in
        let i = Double(k)
        return PeakDef(ang: (i / 16) * .pi * 2 + hash(i * 1.7) * 0.35,
                       dist: 420 + hash(i * 3.1) * 300,
                       h: 150 + hash(i * 7.3) * 170,
                       rad: 70 + hash(i * 11.7) * 90,
                       tip: 30 + hash(i * 13.3) * 140,
                       segs: 3 + (k % 3) + (hash(i * 23.7) < 0.25 ? 3 : 0),
                       sx: 0.78 + hash(i * 29.3) * 0.55,
                       sz: 0.72 + hash(i * 31.1) * 0.5,
                       cap: hash(i * 17.9) < 0.72,
                       lit: hash(i * 37.7) < 0.4)
    }
}
func aerialHaze(_ dist: Double) -> Double { 0.52 * smooth01((dist - 420) / 300) }
func hazeTier(_ h: Double) -> Double {
    let band = 0.52 / 3
    let t = min(2, (h / band).rounded(.down))
    return t * band + (h - t * band) * 0.35
}
func peakSkinLuma(_ u: Double, _ v: Double) -> Double {
    let base = 0.585 + 0.30 * v
    let line = 0.60 + 0.12 * sin(u * .pi * 6 + 1.3) + 0.05 * sin(u * .pi * 14 + 0.5)
    let snow = smooth01((v - line) / 0.10) * 0.36
    let strata = 0.095 * sin(v * 41 + u * .pi * 2 * 3 + hash((v * 14).rounded(.down) * 7.7 + (u * 16).rounded(.down) * 3.1) * 2.2)
    return min(1, base + snow + strata)
}
let PEAK_SUN_AZ = atan2(-80.0, 60.0)
enum PEAK_TINT { static let lit = [1.12, 1.04, 0.9], shadow = [0.76, 0.84, 1.05] }
func peakTone(_ u: Double, _ phase: Double) -> Double {
    let c = cos((u + phase) * .pi * 2)
    let wobble = 0.035 * sin(u * .pi * 10 + 1.7) + 0.018 * sin(u * .pi * 26 + 0.4)
    return smooth01((c * 0.5 + 0.5 - 0.42) / 0.3 + wobble)
}

// ---- wind + crowd life (#791 slice 11) --------------------------------------
enum WIND { static let base = 0.55, gustK = 0.32, rippleK = 0.13, tSlow = 0.011, tFast = 0.043, sK = 0.019 }
func windAt(_ tick: Double, _ s: Double) -> Double {
    let gust = sin(tick * WIND.tSlow + s * WIND.sK)
    let ripple = sin(tick * WIND.tFast + s * WIND.sK * 2.7)
    return max(0, min(1, WIND.base + WIND.gustK * gust + WIND.rippleK * ripple))
}
func flagSway(_ tick: Double, _ phase: Double, _ s: Double) -> (lean: Double, stretch: Double) {
    let w = windAt(tick, s)
    let lean = w * (0.10 * sin(tick * 0.13 + phase) + 0.05 * sin(tick * 0.31 + phase * 2.3))
    let stretch = 1 + w * 0.10 * sin(tick * 0.27 + phase * 1.7)
    return (lean, stretch)
}
let CROWD_COLORS = [0xe8503c, 0x3c8fe8, 0xf0c040, 0x50c878, 0xb060d0, 0xf08030, 0xf2f2f5, 0x30b0a0]
enum CROWD { static let hop = 0.16, rateLo = 0.16, rateHi = 0.28 }
struct CrowdSeat { let x, y, z: Double; let c: Int; let rate, ph, amp: Double }
func crowdPlan(_ seed: Double) -> [CrowdSeat] {
    var out: [CrowdSeat] = []
    for row in 0..<3 {
        let n = 7 - row
        let y = 0.91 + Double(row)
        let z = 0.62 - Double(row) * 0.85
        for i in 0..<n {
            let k = seed * 131 + Double(row * 17 + i)
            if hash(k) < 0.12 { continue }
            out.append(CrowdSeat(x: n > 1 ? -2.4 + (Double(i) + (row % 2 != 0 ? 0.5 : 0)) * (4.8 / Double(n - 1)) : 0, y: y, z: z,
                                 c: CROWD_COLORS[Int((hash(k * 3.7) * Double(CROWD_COLORS.count)).rounded(.down))],
                                 rate: CROWD.rateLo + hash(k * 5.3) * (CROWD.rateHi - CROWD.rateLo),
                                 ph: hash(k * 7.1) * .pi * 2,
                                 amp: 0.6 + hash(k * 9.7) * 0.4))
        }
    }
    return out
}
func crowdHop(_ tick: Double, _ b: CrowdSeat, _ hype: Double) -> Double { hype * b.amp * CROWD.hop * abs(sin(tick * b.rate + b.ph)) }

/// finish-side excitement: full inside ~60 m of the stands, zero past ~280 m
public func crowdHype(_ s: Double, _ standS: Double) -> Double {
    let d = abs(s - standS)
    let u = (280 - d) / 220
    let c = max(0, min(1, u))
    return c * c * (3 - 2 * c)
}

/// the tagged props attachShelf leaves for the frame-loop animator
final class Decor {
    var flags: [(m: Object3D, s: Double, phase: Double, baseZ: Double, baseS: Double)] = []
    var crowd: [(m: Object3D, y0: Double, b: CrowdSeat)] = []
    var standS = Double.infinity
    var attached = false
    func animate(_ tick: Double, _ hype: Double) {
        for f in flags {
            let sw = flagSway(tick, f.phase, f.s)
            f.m.rotation.z = f.baseZ + sw.lean
            f.m.scale.x = f.baseS * sw.stretch
        }
        for c in crowd {
            c.m.position.y = c.y0 + crowdHop(tick, c.b, hype)
            c.m.rotation.z = sin(tick * c.b.rate * 1.35 + c.b.ph) * 0.14 * hype
        }
    }
}

// ---- summit horizon (#638) ---------------------------------------------------
final class SkyObj {
    let group = Group()
    var sun: Mesh!
    var theme = "day"
}

func buildSky(_ course: Course) -> SkyObj {
    let T = themeOf(course)
    let sky = SkyObj()
    let g = sky.group

    let cvs = Canvas2D(2, 256)
    cvs.linearY(0, 256, [(0, Canvas2D.hex(T.skyTop)), (0.62, Canvas2D.hex(T.sky)), (1, Canvas2D.hex(T.fog))], clip: CGRect(x: 0, y: 0, width: 2, height: 256))
    let skyTex = cvs.texture()
    skyTex.colorSpace = .srgb
    let domeMat = MeshBasicMaterial(map: skyTex, depthWrite: false)
    domeMat.side = .back; domeMat.fog = false
    let dome = Mesh(SphereGeometry(800, 20, 14), domeMat)
    dome.position.y = -60
    g.add(dome)

    let sd = SUN[course.theme] ?? SUN["day"]!
    // #4406: the disc carries its own luminance — hot core, theme tint, softened limb
    let disc = Canvas2D(128, 128)
    let full = CGRect(x: 0, y: 0, width: 128, height: 128)
    disc.radial(64, 64, 0, 64, [(0, Canvas2D.rgba(255, 255, 255, 1)), (0.34, Canvas2D.rgba(255, 255, 255, 0.92)), (0.72, Canvas2D.hex(T.sun)), (0.9, Canvas2D.hex(T.sun)), (1, Canvas2D.hex(T.sun, 0))], clip: full)
    let discTex = disc.texture()
    discTex.colorSpace = .srgb
    let discMat = MeshBasicMaterial(map: discTex, transparent: true, depthWrite: false)
    discMat.fog = false
    let discR = course.theme == "dusk" ? 46.0 : 30.0
    let sunDisc = Mesh(CircleGeometry(discR, 40), discMat)
    sunDisc.renderOrder = -2 // behind the halo sprite, in front of the dome
    sunDisc.position.set(sin(sd.az) * cos(sd.el) * 680, sin(sd.el) * 680, cos(sd.az) * cos(sd.el) * 680)
    sunDisc.lookAt(0, sunDisc.position.y * 0.4, 0)
    g.add(sunDisc)
    // #3900: bloom halo — a soft additive glow wrapped around the disc
    let haloC = Canvas2D(128, 128)
    haloC.radial(64, 64, 0, 64, [(0, Canvas2D.rgba(255, 255, 255, 0.30)), (0.35, Canvas2D.rgba(255, 255, 255, 0.11)), (1, Canvas2D.rgba(255, 255, 255, 0))], clip: full)
    let haloTex = haloC.texture()
    haloTex.colorSpace = .srgb
    let haloMat = SpriteMaterial()
    haloMat.map = haloTex; haloMat.color = Color(T.sun); haloMat.transparent = true
    haloMat.blending = .additive; haloMat.depthWrite = false; haloMat.fog = false
    haloMat.opacity = course.theme == "night" ? 0.4 : 0.8
    let halo = Sprite(haloMat)
    let haloR = discR * 3.4
    halo.scale.set(haloR * 2, haloR * 2, 1)
    sunDisc.add(halo)
    sky.sun = sunDisc
    sky.theme = course.theme

    // peaks ring (#665, #3900, #8240): strata-skinned bodies, snow caps, tiered haze
    let peaks = peaksRing()
    let fogC = Color(T.fog)
    let capCol = course.theme == "night" ? 0x9aa4d8 : course.theme == "dusk" ? 0xffe8dc : 0xf4f8ff
    func mixHex(_ c: Int, _ k: Double) -> Color { Color(c).lerp(fogC, k) }
    for pk in peaks {
        let spin = hash(pk.ang * 5.3) * .pi
        var phase = ((spin - PEAK_SUN_AZ) / (.pi * 2)).truncatingRemainder(dividingBy: 1)
        phase = (phase + 1).truncatingRemainder(dividingBy: 1)
        var img = [UInt8](repeating: 255, count: 96 * 128 * 4)
        for py in 0..<128 {
            let v = 1 - Double(py) / 127
            for px in 0..<96 {
                let u = Double(px) / 95
                let l = peakSkinLuma(u, v)
                let t = peakTone(u, phase)
                let o = (py * 96 + px) * 4
                for k in 0..<3 { img[o + k] = UInt8(clamp255(255 * l * (PEAK_TINT.shadow[k] + (PEAK_TINT.lit[k] - PEAK_TINT.shadow[k]) * t))) }
            }
        }
        let tex = Canvas2D.texture(rgba: img, 96, 128)
        tex.colorSpace = .srgb
        let haze = hazeTier(aerialHaze(pk.dist))
        // flatShading: per-face normals, so each flank is a plane the sun catches or leaves
        let body = MeshLambertMaterial(map: tex, color: mixHex(hex3(pk.lit ? T.peakSun : pk.cap ? T.peak : T.peakRock), haze))
        let peak = Mesh(ConeGeometry(pk.rad, pk.h, pk.segs).flatShaded(), body)
        peak.position.set(sin(pk.ang) * pk.dist, -pk.h + pk.tip + pk.h / 2, cos(pk.ang) * pk.dist)
        peak.scale.set(pk.sx, 1, pk.sz)
        peak.rotation.y = spin
        if pk.cap {
            let cap = Mesh(ConeGeometry(pk.rad * 0.32, pk.h * 0.25, pk.segs).flatShaded(), MeshLambertMaterial(color: mixHex(capCol, haze * 0.9)))
            cap.position.y = pk.h * 0.345
            cap.rotation.y = peak.rotation.y
            peak.add(cap)
        }
        g.add(peak)
    }
    return sky
}

// ---- cloud sea under the summit gate (#1621) --------------------------------
public enum CLOUD_LAYER {
    public static let below = 10.0, above = 26.0, hole = 30.0, ahead = 120.0, radius = 300.0
    public static let count = 56, minR = 14.0, maxR = 46.0, minA = 0.40, maxA = 0.80
}
struct CloudEntry { let x, y, z, r, a: Double }
func cloudPlan(_ course: Course) -> (entries: [CloudEntry], layerY: Double) {
    let P0 = slopePos(course, 0, 0)
    let th = P0.th
    let cx = P0.x + sin(th) * CLOUD_LAYER.ahead
    let cz = P0.z + cos(th) * CLOUD_LAYER.ahead
    let yTop = P0.y - CLOUD_LAYER.below
    let yBot = P0.y - CLOUD_LAYER.above
    let seed = Double(1000 + course.idx * 77)
    var entries: [CloudEntry] = []
    for k in 0..<CLOUD_LAYER.count {
        let i = Double(k)
        let ang = hash(seed * 1.37 + i * 7.31) * .pi * 2
        let dist = CLOUD_LAYER.hole + (CLOUD_LAYER.radius - CLOUD_LAYER.hole) * hash(seed * 2.71 + i * 3.97).squareRoot()
        var ex = cx + cos(ang) * dist
        var ez = cz + sin(ang) * dist
        let dx = ex - P0.x, dz = ez - P0.z
        let dp = (dx * dx + dz * dz).squareRoot()
        if dp < CLOUD_LAYER.hole {
            if dp < 1e-6 { ex = P0.x + CLOUD_LAYER.hole; ez = P0.z }
            else { ex = P0.x + (dx / dp) * CLOUD_LAYER.hole; ez = P0.z + (dz / dp) * CLOUD_LAYER.hole }
        }
        entries.append(CloudEntry(x: ex, y: yTop - (yTop - yBot) * hash(seed * 3.37 + i * 5.11), z: ez,
                                  r: CLOUD_LAYER.minR + (CLOUD_LAYER.maxR - CLOUD_LAYER.minR) * hash(seed * 4.19 + i * 2.23),
                                  a: CLOUD_LAYER.minA + (CLOUD_LAYER.maxA - CLOUD_LAYER.minA) * hash(seed * 5.23 + i * 4.7)))
    }
    return (entries, P0.y - (CLOUD_LAYER.below + CLOUD_LAYER.above) / 2)
}

nonisolated(unsafe) private var cloudTexCache: Texture? = nil
/// #3898: a cumulus — a lobe cluster, a cool underside, a lit top rim
func cloudPuffTexture() -> Texture {
    if let t = cloudTexCache { return t }
    let c = Canvas2D(128, 128)
    let lobes: [(Double, Double, Double)] = [(38, 74, 26), (64, 62, 30), (90, 72, 24), (52, 48, 20), (76, 44, 18), (26, 68, 16), (102, 66, 14), (64, 80, 30), (46, 80, 22), (82, 80, 22)]
    for (lx, ly, lr) in lobes {
        c.radial(lx, ly, lr * 0.15, lr, [(0, Canvas2D.rgba(255, 255, 255, 0.42)), (0.7, Canvas2D.rgba(255, 255, 255, 0.22)), (1, Canvas2D.rgba(255, 255, 255, 0))],
                 clip: CGRect(x: lx - lr, y: ly - lr, width: lr * 2, height: lr * 2))
    }
    c.blur(radius: 3) // ctx.filter = 'blur(3px)'
    c.linearY(30, 108, [(0, Canvas2D.rgba(255, 255, 255, 0.55)), (0.45, Canvas2D.rgba(255, 255, 255, 0)), (1, Canvas2D.rgba(150, 160, 185, 0.40))],
              clip: CGRect(x: 0, y: 0, width: 128, height: 128), blend: .sourceAtop)
    let t = c.texture()
    t.colorSpace = .srgb
    cloudTexCache = t
    return t
}

final class Clouds { let group = Group(); var layerY = 0.0 }
func buildClouds(_ course: Course) -> Clouds {
    let plan = cloudPlan(course)
    let out = Clouds()
    let tex = cloudPuffTexture()
    let tint = course.theme == "night" ? 0x93a0d6 : course.theme == "dusk" ? 0xffd7bd : 0xffffff
    for e in plan.entries {
        let m = SpriteMaterial()
        m.map = tex; m.color = Color(tint); m.transparent = true; m.opacity = e.a; m.depthWrite = false
        let sp = Sprite(m)
        sp.position.set(e.x, e.y, e.z)
        sp.scale.set(e.r * 2, e.r * 1.55, 1)
        out.group.add(sp)
    }
    out.layerY = plan.layerY
    return out
}

// ---- shelf props (#638) ------------------------------------------------------
// #808 / #844 facing law
func acrossYaw(_ e: Prop, _ th: Double) -> Double { th + (e.x > 0 ? 1 : e.x < 0 ? -1 : 0) * .pi / 2 }
func propYaw(_ e: Prop, _ th: Double) -> Double { e.orient == "rand" ? e.rot : acrossYaw(e, th) }

/// The shelf's CC0 models, one template per id+theme (night and dusk tint the materials).
final class Shelf {
    let url: (String) -> URL?
    private var templates: [String: Object3D?] = [:]
    init(url: @escaping (String) -> URL?) { self.url = url }
    func template(_ id: String, _ theme: String) -> Object3D? {
        let key = "\(id)|\(theme)"
        if let t = templates[key] { return t }
        var src: Object3D? = nil
        if let u = url(id), let root = try? GLTFLoader.load(url: u) {
            let tint = theme == "night" ? 0x5a66b0 : theme == "dusk" ? 0xffcfa0 : nil
            if let tint {
                root.traverse { o in
                    guard let m = o as? Mesh else { return }
                    m.material = m.material.clone()
                    m.material.color = m.material.color.multiplied(Color(tint))
                }
            }
            src = root
        }
        templates[key] = src
        return src
    }
}

/// attachShelf: every plan entry whose model loaded becomes a clone of its GLB
/// (flags and the grandstand crowd tagged for the animator). Returns the ids
/// that loaded, so buildScenery keeps a primitive exactly where a model failed.
func attachShelf(_ course: Course, plan: [Prop], shelf: Shelf, into g: Chunked, decor: Decor) -> Set<String> {
    var models: [String: Object3D] = [:]
    for id in Set(plan.map { $0.id }) { if let t = shelf.template(id, course.theme) { models[id] = t } }
    if let gs0 = plan.first(where: { $0.id == "grandstand" }), models["grandstand"] != nil { decor.standS = gs0.s }
    let crowdGeo = BoxGeometry(0.26, 0.22, 0.22)
    let nightTint = course.theme == "night" ? 0.5 : course.theme == "dusk" ? 0.82 : 1
    for e in plan {
        guard let src = models[e.id] else { continue }
        let m = src.clone(true)
        if let tint = e.tint {
            m.traverse { o in
                guard let me = o as? Mesh else { return }
                me.material = me.material.clone()
                me.material.color = me.material.color * tint
            }
        }
        let p = slopePos(course, e.s, e.x)
        m.position.set(p.x, p.y - 0.05, p.z)
        m.scale.setScalar(e.scale)
        m.rotation.y = propYaw(e, p.th)
        if e.id == "flag" {
            decor.flags.append((m, e.s, hash(e.s * 0.31 + e.x * 7.7) * .pi * 2, m.rotation.z, e.scale))
        }
        if e.id == "grandstand" {
            let seed = jsRound(e.s * 7 + e.x * 13.1)
            for b in crowdPlan(seed) {
                let c = Mesh(crowdGeo, MeshLambertMaterial(color: Color(b.c) * nightTint))
                c.position.set(b.x, b.y, b.z)
                m.add(c)
                decor.crowd.append((c, b.y, b))
            }
        }
        g.at(e.s).add(m)
    }
    decor.attached = !models.isEmpty
    return Set(models.keys)
}

func makeSpriteTexture(_ r: Double, _ g: Double, _ b: Double) -> Texture {
    let c = Canvas2D(64, 64)
    c.radial(32, 32, 2, 30, [(0, Canvas2D.rgba(r, g, b, 1)), (1, Canvas2D.rgba(r, g, b, 0))], clip: CGRect(x: 0, y: 0, width: 64, height: 64))
    return c.texture()
}
