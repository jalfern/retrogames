// SSX art.js, part 3: the rider rig (root -> yaw -> roll -> body), the
// primitive body every rider starts as, the board with its livery, poseRider,
// and the spray field. The KayKit hero body that replaces the primitives is
// in Hero.swift. Ported from src/games/SSX/art.js.

import Foundation
import CoreGraphics
import MiniThree
import RetroKit
#if canImport(SSXCore)
import SSXCore
#endif

/// root.userData in art.js: the rig's named parts
public final class RiderRig {
    public let root = Group()
    let yaw = Group(), roll = Group()
    var board: Mesh? = nil
    var legs: Mesh? = nil, armR: Mesh? = nil
    var hero: HeroRig? = nil
}

func buildPrimitiveBody(_ rig: RiderRig, _ color: Int) {
    let mat = MeshLambertMaterial(color: Color(color))
    let dark = MeshLambertMaterial(color: Color(0x20242c))
    let suit = MeshLambertMaterial(color: Color(0xf2f2f5))
    let board = Mesh(BoxGeometry(1.7, 0.09, 0.44), mat)
    board.position.y = 0.05
    let bootL = Mesh(BoxGeometry(0.34, 0.26, 0.3), dark)
    bootL.position.set(0.42, 0.22, 0)
    let bootR = Mesh(BoxGeometry(0.34, 0.26, 0.3), dark)
    bootR.position.set(-0.42, 0.22, 0)
    let legs = Mesh(BoxGeometry(0.7, 0.5, 0.3), suit)
    legs.position.set(0, 0.55, 0)
    let torso = Mesh(BoxGeometry(0.62, 0.66, 0.34), mat)
    torso.position.set(0, 1.05, 0)
    let armL = Mesh(BoxGeometry(0.18, 0.52, 0.18), suit)
    armL.position.set(0.42, 1.12, 0)
    let armR = Mesh(BoxGeometry(0.18, 0.52, 0.18), suit)
    armR.position.set(-0.42, 1.12, 0)
    let head = Mesh(SphereGeometry(0.2, 10, 8), MeshLambertMaterial(color: Color(0xa8d8ef)))
    head.position.set(0, 1.52, 0)
    let gog = Mesh(BoxGeometry(0.3, 0.1, 0.24), MeshBasicMaterial(color: Color(0xffc23e)))
    gog.position.set(0, 1.55, 0.12)
    rig.roll.add(board, bootL, bootR, legs, torso, armL, armR, head, gog)
    rig.board = board; rig.legs = legs; rig.armR = armR
}

/// makeHeroRider: the primitive body at once; the KayKit body (same skeleton
/// for all six riders) replaces it when `heroURL` resolves and the GLB loads.
func makeHeroRider(_ color: Int, _ modelFile: String, _ id: Int, heroURL: (String) -> URL?) -> RiderRig {
    let rig = RiderRig()
    rig.root.add(rig.yaw); rig.yaw.add(rig.roll)
    buildPrimitiveBody(rig, color)
    if let u = heroURL(modelFile) { attachHero(rig, url: u, color: color, id: id) }
    return rig
}

public let RIDER_MODELS = ["rogue", "knight", "barbarian", "mage", "rogue_plain", "rogue"]

// ---- the board ----------------------------------------------------------------

/// three's CubicBezierCurve point
private func bez(_ t: Double, _ p0: Double, _ p1: Double, _ p2: Double, _ p3: Double) -> Double {
    let k = 1 - t
    return k * k * k * p0 + 3 * k * k * t * p1 + 3 * k * t * t * p2 + t * t * t * p3
}

/// makeBoard's ExtrudeGeometry(shape, depth 0.05, bevel 0.02 x 0.02, 2 bevel
/// segments, 14 curve segments) + rotateX(-PI/2): the outline swept through
/// the bevel layers, lids fanned from the centre, de-indexed so the normals
/// are per face as three's are. (three triangulates the lids with earcut; the
/// faces differ, the surface does not.)
func boardGeometry() -> (geo: BufferGeometry, L: Double) {
    let L = 1.78, NOSE = 0.16, WAIST = 0.17, TIPW = 0.19
    let curves: [[(Double, Double)]] = [
        [(L / 2, 0), (L / 2 - NOSE, TIPW * 0.9), (0.15, WAIST), (-0.45, WAIST * 1.02)],
        [(-0.45, WAIST * 1.02), (-L / 2 + NOSE, TIPW * 0.95), (-L / 2, TIPW * 0.4), (-L / 2, 0)],
        [(-L / 2, 0), (-L / 2, -TIPW * 0.4), (-L / 2 + NOSE, -TIPW * 0.95), (-0.45, -WAIST * 1.02)],
        [(-0.45, -WAIST * 1.02), (0.15, -WAIST), (L / 2 - NOSE, -TIPW * 0.9), (L / 2, 0)],
    ]
    var contour: [(Double, Double)] = []
    for c in curves {
        for i in 0..<14 {
            let t = Double(i) / 14
            contour.append((bez(t, c[0].0, c[1].0, c[2].0, c[3].0), bez(t, c[0].1, c[1].1, c[2].1, c[3].1)))
        }
    }
    let n = contour.count
    // outward normals (the outline runs counter-clockwise)
    var normals: [(Double, Double)] = []
    for i in 0..<n {
        let a = contour[(i + n - 1) % n], b = contour[(i + 1) % n]
        let dx = b.0 - a.0, dy = b.1 - a.1
        let l = max(1e-9, (dx * dx + dy * dy).squareRoot())
        normals.append((dy / l, -dx / l))
    }
    // (height, outward offset) per layer: bottom bevel, wall, top bevel
    let q = Double.pi / 4
    let layers: [(Double, Double)] = [(-0.02, 0), (-0.02 * cos(q), 0.02 * sin(q)), (0, 0.02), (0.05, 0.02), (0.05 + 0.02 * sin(q), 0.02 * cos(q)), (0.07, 0)]
    func pt(_ layer: Int, _ i: Int) -> [Float] {
        let (y, off) = layers[layer]
        let k = i % n
        return [Float(contour[k].0 + normals[k].0 * off), Float(y), Float(-(contour[k].1 + normals[k].1 * off))]
    }
    var pos: [Float] = []
    for i in 0..<n {
        pos += [0, Float(layers[5].0), 0]; pos += pt(5, i); pos += pt(5, i + 1)   // top lid
        pos += [0, Float(layers[0].0), 0]; pos += pt(0, i + 1); pos += pt(0, i)   // bottom lid
        for l in 0..<5 {
            pos += pt(l, i); pos += pt(l, i + 1); pos += pt(l + 1, i + 1)
            pos += pt(l, i); pos += pt(l + 1, i + 1); pos += pt(l + 1, i)
        }
    }
    let g = BufferGeometry()
    g.setAttribute("position", BufferAttribute(pos, 3))
    return (g, L)
}

public func makeBoard(_ color: Int, _ style: Int = 0, _ id: Int = 0) -> Mesh {
    let (geo, L) = boardGeometry()
    let pos = geo.attributes["position"]!
    var col = [Float](repeating: 0, count: pos.count * 3)
    // darker top base: the bright rider hues blow out on night/dusk snow (#615)
    let cA = Color(color) * 0.72
    let cB = Color(0x10141c)
    let cTip = Color(0xdfe6f0)
    func paint(_ x: Double, _ a: Double) -> Color {
        switch style % 6 {
        case 1: return cA
        case 2: return Int((abs(x) * 3.5).rounded(.down)) % 2 == 0 ? cTip : cA
        case 3: return cA.lerp(cTip, a * 0.9)
        case 4: return a > 0.5 ? cA : cB
        case 5: return x > 0 ? cA : cTip
        default: return sin(x * 6.2) > 0.15 ? cB : cA
        }
    }
    for i in 0..<pos.count {
        let x = Double(pos.array[i * 3]), y = Double(pos.array[i * 3 + 1])
        let a = abs(x) / (L / 2)
        pos.array[i * 3 + 1] = Float(y + 0.16 * pow(max(0, a - 0.62) / 0.38, 2))
        let c = y < 0.012 ? cB : a > 0.8 ? cTip : paint(x, a)
        col[i * 3] = Float(c.r); col[i * 3 + 1] = Float(c.g); col[i * 3 + 2] = Float(c.b)
    }
    geo.setAttribute("color", BufferAttribute(col, 3))
    geo.computeVertexNormals()
    let mat = MeshLambertMaterial()
    mat.vertexColors = true
    let mesh = Mesh(geo, mat)
    mesh.position.y = 0.045
    // livery decal: bib number + logo shape, unlit so it reads at night/dusk (#615)
    let decal = Mesh(PlaneGeometry(0.46, 0.15), MeshBasicMaterial(map: liveryTexture(id + 1, id % 6), transparent: true, depthWrite: false))
    decal.rotation.x = -.pi / 2
    decal.position.set(0.18, 0.072, 0)
    mesh.add(decal)
    return mesh
}

nonisolated(unsafe) private var liveryCache: [String: Texture] = [:]
func liveryTexture(_ num: Int, _ logo: Int) -> Texture {
    let key = "\(num)|\(logo)"
    if let t = liveryCache[key] { return t }
    let c = Canvas2D(192, 64)
    let ink = Canvas2D.rgba(255, 255, 255, 0.92)
    c.textCentered(String(num), 72, 34, size: 44, ink)
    // per-rider logo mark (right of the bib)
    let lx = 148.0, ly = 32.0
    switch logo {
    case 0: c.stroke([(lx - 16, ly + 10), (lx, ly - 12), (lx + 16, ly + 10)], ink, width: 5, round: true)
    case 1:
        var pts: [(Double, Double)] = []
        for i in 0..<5 {
            let a = -Double.pi / 2 + (Double(i) * 2 * .pi) / 5, b = a + .pi / 5
            pts.append((lx + cos(a) * 16, ly + sin(a) * 16)); pts.append((lx + cos(b) * 7, ly + sin(b) * 7))
        }
        c.fill(pts, ink)
    case 2: c.fill([(lx + 4, ly - 16), (lx - 10, ly + 4), (lx - 1, ly + 4), (lx - 4, ly + 16), (lx + 10, ly - 4), (lx + 1, ly - 4)], ink)
    case 3: c.circle(lx, ly, 14, stroke: ink, width: 5); c.circle(lx, ly, 5, fill: ink)
    case 4: c.stroke([(lx, ly - 15), (lx + 14, ly + 11), (lx - 14, ly + 11)], ink, width: 5, close: true, round: true)
    default: c.fillRect(lx - 14, ly - 12, 9, 24, ink); c.fillRect(lx + 5, ly - 12, 9, 24, ink)
    }
    let t = c.texture()
    t.colorSpace = .srgb
    liveryCache[key] = t
    return t
}

// ---- posing ---------------------------------------------------------------------

/// map sim state to a hero pose name
func heroPose(_ r: Rider, _ override: String?) -> String {
    if let o = override { return o }
    if r.tumble > 0 { return "tumble" }
    if r.air { return r.grab != 0 ? (r.grabKind >= 0 && r.grabKind < GRAB_POSES.count ? GRAB_POSES[r.grabKind] : "grab") : "air" }
    if r.crouch { return "crouch" }
    if r.manual { return "manual" }
    if r.tuck { return "tuck" }
    if r.scrub { return "crouch" }
    return "stand"
}

/// pose a rig from sim state — crouch, grab, tumble, tilt
func poseRider(_ rig: RiderRig, _ r: Rider, _ tick: Int, _ override: String?) {
    let roll = rig.roll, root = rig.root
    let pose = heroPose(r, override)
    let t = Double(tick)
    if r.tumble > 0 {
        roll.rotation = Euler(t * 0.6, roll.rotation.y, sin(t * 0.9) * 1.2)
        root.scale.y = 1
        if let h = rig.hero { blendHero(h, pose, tick) }
        else { rig.legs?.scale.y = 1; rig.armR?.rotation.z = 2 }
        return
    }
    if r.air {
        // #904: flips are FRONT/BACK somersaults about z; #791 slice 12: the invert rolls about x
        roll.rotation = Euler((r.invert * .pi) / 180, roll.rotation.y, (r.flip * .pi) / 180 * (r.flip < 0 ? -1 : 1) * -1)
        root.scale.y = 1
        if let h = rig.hero {
            blendHero(h, pose, tick)
            weldBoots(rig, h)
            if let side = REACH_ARM[pose] { solveGrabHand(rig, h, side) }
        } else {
            rig.armR?.rotation.z = r.grab != 0 ? (r.grabKind == 0 || r.grabKind == 2 || r.grabKind == 5 ? 1.5 : 1.1) : 0.35
            rig.legs?.scale.y = 0.9
        }
        return
    }
    let c = r.crouch ? 0.78 : r.tuck ? 0.66 : 1
    // #791: landing impact — the body compresses toward the deck for a beat
    let stomp = override == nil && r.stomp > 0 ? min(0.24, 0.05 + r.stompPow * 0.19) : 0
    // #904: a carve tips the deck onto its edge about x; #3901: a manual rides nose-up about z
    roll.rotation = Euler(r.steerSm * 0.28, roll.rotation.y, r.manual ? -0.38 : 0)
    root.scale.y = 1 - stomp
    if let h = rig.hero {
        blendHero(h, pose, tick)
        weldBoots(rig, h)
        if let side = REACH_ARM[pose] { solveGrabHand(rig, h, side) }
    } else {
        rig.legs?.scale.y = c * (1 - stomp)
        rig.legs?.position.y = 0.55 * c * (1 - stomp)
        rig.armR?.rotation.z = r.tuck ? 0.9 : 0.2
    }
}

// ---- spray --------------------------------------------------------------------

final class SprayField {
    let pts: Points
    let geo = BufferGeometry()
    let attr: BufferAttribute
    let n: Int
    var head = 0
    init(lite: Bool) {
        n = lite ? 90 : 220
        var pos = [Float](repeating: 0, count: n * 3)
        for i in 0..<n { pos[i * 3 + 1] = -9999 }
        attr = BufferAttribute(pos, 3)
        geo.setAttribute("position", attr)
        let m = PointsMaterial()
        m.size = 0.5; m.map = makeSpriteTexture(255, 255, 255); m.transparent = true; m.depthWrite = false; m.color = Color(0xffffff)
        pts = Points(geo, m)
        pts.frustumCulled = false
    }
}
