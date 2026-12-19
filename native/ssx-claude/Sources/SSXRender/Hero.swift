// SSX art.js, part 4: the hero rider (#548, #620). Every rider rides a CC0
// KayKit Adventurers body (public/models/characters/<file>.glb; the pack
// shares one skeleton). Pose bases are baked frames of the pack's own clips
// (Idle / Jump_Start / Jump_Idle); tuck, grab, tumble and manual are those
// bases plus authored per-bone offsets. Every bone blends toward its target
// each frame; the boots are welded to the deck and the grab hand is solved
// onto the nose band after the blend (#883, #967, #971).
// Ported from src/games/SSX/art.js — keep the numbers in step.

import Foundation
import MiniThree
#if canImport(SSXCore)
import SSXCore
#endif

let HERO_POSES = ["stand", "tuck", "crouch", "air", "grab", "grabFlat", "grabIndy", "grabMethod", "grabSalis", "grabNose", "grabTail", "tumble", "manual"]
let HERO_HEIGHT = 1.74

/// one bone's target: position and / or quaternion (bone-local)
struct BoneTarget { var p: Vector3? = nil; var q: Quaternion? = nil }
typealias HeroPoseTable = [String: BoneTarget]

/// three's PropertyBinding.sanitizeNodeName, which GLTFLoader runs every node
/// name through: "foot.l" -> "footl"
func sanitizeNodeName(_ s: String) -> String {
    String(s.map { $0.isWhitespace ? "_" : $0 }.filter { !"[].:/".contains($0) })
}

func sampleClip(_ clip: AnimationClip, _ time: Double) -> HeroPoseTable {
    var pose: HeroPoseTable = [:]
    for tr in clip.tracks {
        let bone = sanitizeNodeName(tr.nodeName)
        if tr.path == "position" {
            let v = tr.evaluate(time)
            pose[bone, default: BoneTarget()].p = Vector3(v[0], v[1], v[2])
        } else if tr.path == "quaternion" {
            let v = tr.evaluate(time)
            pose[bone, default: BoneTarget()].q = Quaternion(v[0], v[1], v[2], v[3])
        }
    }
    return pose
}

// per-bone euler offsets (radians, bone-local axes), composed onto the base.
// A fourth entry is a y shift of the bone's position.
let STANCE: [String: [Double]] = [
    "hips": [0, 0.55, 0],
    "spine": [0, 0.5, 0],
    "chest": [0, 0.25, 0],
    "head": [0.02, -1.3, 0],
    "footl": [0, -0.55, 0],
    "footr": [0, -0.55, 0],
]
private let GRAB_LEGS: [String: [Double]] = [
    "upperlegl": [0.5, 0, 0.05], "lowerlegl": [-1.3, 0, 0], "footl": [1.0, 0, 0],
    "upperlegr": [0.6, 0, -0.05], "lowerlegr": [-1.2, 0, 0], "footr": [0.7, 0, 0],
]
private func withGrabLegs(_ d: [String: [Double]]) -> [String: [Double]] { d.merging(GRAB_LEGS) { a, _ in a } }
let OFFS: [String: [String: [Double]]] = [
    "tuck": [
        "hips": [0, 0, 0, -0.10], "spine": [0.45, 0, 0], "chest": [0.8, 0, 0], "head": [-0.5, 0, 0],
        "upperlegl": [0.9, 0, 0.05], "lowerlegl": [-1.65, 0, 0], "footl": [0.7, 0, 0],
        "upperlegr": [0.8, 0, -0.05], "lowerlegr": [-1.55, 0, 0], "footr": [0.7, 0, 0],
        "upperarml": [1.1, 0, 0.4], "lowerarml": [1.5, 0, 0],
        "upperarmr": [1.1, 0, -0.4], "lowerarmr": [1.5, 0, 0],
    ],
    "crouch": [
        "hips": [0, 0, 0, -0.16], "spine": [0.2, 0, 0], "chest": [0.28, 0, 0], "head": [-0.12, 0, 0],
        "upperlegl": [0.75, 0, 0.04], "lowerlegl": [-1.5, 0, 0], "footl": [0.6, 0, 0],
        "upperlegr": [0.68, 0, -0.04], "lowerlegr": [-1.42, 0, 0], "footr": [0.6, 0, 0],
        "upperarml": [0.5, 0, 0.25], "lowerarml": [0.8, 0, 0],
        "upperarmr": [0.5, 0, -0.25], "lowerarmr": [0.8, 0, 0],
    ],
    // #615: boardslide grab — the torso leans to the nose, the legs stay planted
    "grab": withGrabLegs([
        "hips": [0.75, 0.18, 0], "spine": [1.0, 0.15, 0], "chest": [1.15, 0.1, 0], "head": [1.25, -0.25, 0],
        "upperarml": [2.45, 0, 0.45], "lowerarml": [-0.15, 0, 0],
        "upperarmr": [2.0, 0, -0.7], "lowerarmr": [0.8, 0, 0],
    ]),
    // #791 slice 6: one pose per named grab
    "grabNose": withGrabLegs([
        "hips": [0.75, 0.18, 0], "spine": [1.0, 0.15, 0], "chest": [1.15, 0.1, 0], "head": [1.25, -0.25, 0],
        "upperarml": [2.45, 0, 0.45], "lowerarml": [-0.15, 0, 0],
        "upperarmr": [2.0, 0, -0.7], "lowerarmr": [0.8, 0, 0],
    ]),
    "grabFlat": withGrabLegs([
        "hips": [0.42, 0.18, 0], "spine": [0.7, 0.15, 0], "chest": [0.8, 0.1, 0], "head": [0.9, -0.25, 0],
        "upperarml": [2.45, 0, 0.45], "lowerarml": [-0.15, 0, 0],
        "upperarmr": [2.0, 0, -0.7], "lowerarmr": [0.8, 0, 0],
    ]),
    "grabIndy": withGrabLegs([
        "hips": [0.42, -0.18, 0], "spine": [0.7, -0.15, 0], "chest": [0.8, -0.1, 0], "head": [0.9, 0.25, 0],
        "upperarml": [2.0, 0, 0.7], "lowerarml": [0.8, 0, 0],
        "upperarmr": [2.45, 0, -0.45], "lowerarmr": [-0.15, 0, 0],
    ]),
    "grabMethod": withGrabLegs([
        "hips": [0.36, -0.42, 0], "spine": [0.62, -0.34, 0], "chest": [0.74, -0.24, 0], "head": [0.86, 0.3, 0],
        "upperarml": [1.9, 0, 0.7], "lowerarml": [0.85, 0, 0],
        "upperarmr": [2.62, 0, -0.32], "lowerarmr": [-0.2, 0, 0],
    ]),
    "grabSalis": withGrabLegs([
        "hips": [0.36, -0.42, 0], "spine": [0.62, -0.34, 0], "chest": [0.74, -0.24, 0], "head": [0.86, 0.3, 0],
        "upperarml": [2.62, 0, 0.32], "lowerarml": [-0.2, 0, 0],
        "upperarmr": [1.9, 0, -0.7], "lowerarmr": [0.85, 0, 0],
    ]),
    "grabTail": withGrabLegs([
        "hips": [-0.4, -0.18, 0], "spine": [-0.6, -0.15, 0], "chest": [-0.7, -0.1, 0], "head": [0.2, 0.25, 0],
        "upperarml": [1.2, 0, 0.5], "lowerarml": [0.9, 0, 0],
        "upperarmr": [1.7, 0, -0.95], "lowerarmr": [0.35, 0, 0],
    ]),
    "tumble": [
        "hips": [0, 0.3, 0], "spine": [-0.35, -0.2, 0], "chest": [-0.2, -0.1, 0], "head": [0.5, 0.35, 0],
        "upperarml": [-0.5, 0, 1.2], "lowerarml": [0.3, 0, 0],
        "upperarmr": [-2.9, 0, -0.4], "lowerarmr": [0.5, 0, 0],
        "upperlegl": [0.8, 0, 0.35], "lowerlegl": [-0.9, 0, 0], "footl": [0.3, 0, 0],
        "upperlegr": [-0.4, 0, -0.35], "lowerlegr": [0.6, 0, 0],
    ],
    "air": [
        "upperlegl": [0.12, 0, 0.06], "lowerlegl": [-0.35, 0, 0],
        "upperlegr": [0.1, 0, -0.06], "lowerlegr": [-0.3, 0, 0],
    ],
    // #3901 manual — weight over the tail
    "manual": [
        "hips": [0, 0, 0, -0.04], "spine": [-0.3, 0, 0], "chest": [-0.42, 0, 0], "head": [0.52, 0, 0],
        "upperlegl": [0.42, 0, 0.05], "lowerlegl": [-0.95, 0, 0], "footl": [0.5, 0, 0],
        "upperlegr": [-0.34, 0, -0.05], "lowerlegr": [0.2, 0, 0], "footr": [0.62, 0, 0],
        "upperarml": [0.9, 0, 0.5], "lowerarml": [0.7, 0, 0],
        "upperarmr": [-0.8, 0, -0.35], "lowerarmr": [0.5, 0, 0],
    ],
]
let POSE_BASE: [String: String] = [
    "stand": "stand", "tuck": "stand", "crouch": "crouch", "air": "air", "grab": "air", "grabFlat": "air", "grabIndy": "air",
    "grabMethod": "air", "grabSalis": "air", "grabNose": "air", "grabTail": "air", "tumble": "air", "manual": "stand",
]

func poseOffset(_ name: String, _ bone: String) -> [Double]? {
    let a = STANCE[bone]
    let b = OFFS[name]?[bone]
    guard let a = a else { return b }
    guard let b = b else { return a }
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2], (a.count > 3 ? a[3] : 0) + (b.count > 3 ? b[3] : 0)]
}

func applyOffsets(_ base: HeroPoseTable, _ name: String) -> HeroPoseTable {
    var t: HeroPoseTable = [:]
    for (bone, b) in base {
        var e = b
        let o = poseOffset(name, bone)
        if let o = o, let p = e.p, o.count > 3 { e.p = Vector3(p.x, p.y + o[3], p.z) }
        if let q = e.q {
            let r = o ?? [0, 0, 0]
            e.q = q.multiplied(Quaternion.fromEuler(Euler(r[0], r[1], r[2])))
        }
        t[bone] = e
    }
    return t
}

func composeTargets(_ clips: [String: AnimationClip]) -> [String: HeroPoseTable] {
    var bases: [String: HeroPoseTable] = [:]
    if let c = clips["Idle"] { bases["stand"] = sampleClip(c, 0) }
    if let c = clips["Jump_Start"] { bases["crouch"] = sampleClip(c, 0.34) }
    if let c = clips["Jump_Idle"] { bases["air"] = sampleClip(c, 0.3) }
    var targets: [String: HeroPoseTable] = [:]
    for name in HERO_POSES { if let b = bases[POSE_BASE[name]!] { targets[name] = applyOffsets(b, name) } }
    return targets
}

struct IdleRing { let frames: [HeroPoseTable]; let n: Int; let duration: Double }

// The stand pose is the model's own Idle clip sampled around its loop (#615)
func buildIdleRing(_ clips: [String: AnimationClip], _ n: Int = 48) -> IdleRing? {
    guard let clip = clips["Idle"], clip.duration > 0 else { return nil }
    let frames = (0..<n).map { applyOffsets(sampleClip(clip, (Double($0) / Double(n)) * clip.duration), "stand") }
    return IdleRing(frames: frames, n: n, duration: clip.duration)
}

/// root.userData.hero in art.js
final class HeroRig {
    let model: Group
    let bones: [String: Object3D]
    let board: Mesh
    let targets: [String: HeroPoseTable]
    let idleRing: IdleRing?
    var pose = "stand"
    var cur: [String: (p: Vector3, q: Quaternion)] = [:]
    /// ua.userData.grabBase: the reach shoulder's posed position, per side
    var grabBase: [String: Vector3] = [:]
    /// the boot box on each foot bone
    var boots: [String: Mesh] = [:]
    init(model: Group, bones: [String: Object3D], board: Mesh, targets: [String: HeroPoseTable], idleRing: IdleRing?) {
        self.model = model; self.bones = bones; self.board = board; self.targets = targets; self.idleRing = idleRing
    }
}

/// One parsed GLB, kept unposed: riders take clones (the course visuals are
/// rebuilt every heat; the file is read and its poses baked once).
private final class HeroTemplate {
    let rigRoot: Object3D
    let targets: [String: HeroPoseTable]
    let idleRing: IdleRing?
    let minY: Double, height: Double
    init?(_ url: URL) {
        guard let data = try? Data(contentsOf: url), let gltf = try? GLTFLoader.parseGLTF(data) else { return nil }
        var clips: [String: AnimationClip] = [:]
        for a in gltf.animations { clips[a.name] = a }
        rigRoot = gltf.scene.children.first { sanitizeNodeName($0.name) == "Rig" } ?? gltf.scene
        // Box3().setFromObject(rigRoot): the skinned rest pose
        let box = box3FromSkinnedObject(rigRoot)
        guard box.max.y > box.min.y else { return nil }
        minY = box.min.y; height = box.max.y - box.min.y
        targets = composeTargets(clips)
        idleRing = buildIdleRing(clips)
    }
}
nonisolated(unsafe) private var heroTemplates: [String: HeroTemplate?] = [:]

/// makeHeroRider's load: swap the primitive body for the KayKit rig + board.
/// The web does this when the fetch lands; here the file is local, so the
/// body is in place before the first frame. A missing or bad file leaves the
/// primitive body (the web's `hero = false`).
func attachHero(_ rig: RiderRig, url: URL, color: Int, id: Int) {
    let key = url.path
    if heroTemplates[key] == nil { heroTemplates[key] = .some(HeroTemplate(url)) }
    guard let tpl = heroTemplates[key] ?? nil else { return }
    let rigRoot = cloneSkinned(tpl.rigRoot)
    var bones: [String: Object3D] = [:]
    rigRoot.traverse { bones[sanitizeNodeName($0.name)] = $0 }
    let model = Group()
    model.add(rigRoot)
    let k = HERO_HEIGHT / tpl.height
    model.scale.setScalar(k)
    model.position.y = -(tpl.minY * k)
    let board = makeBoard(color, id, id)
    rig.roll.clear()
    rig.roll.add(model, board)
    let hero = HeroRig(model: model, bones: bones, board: board, targets: tpl.targets, idleRing: tpl.idleRing)
    let bootGeo = BoxGeometry(0.3, 0.22, 0.46)
    let bootMat = MeshLambertMaterial(color: Color(0x232830))
    for side in ["l", "r"] {
        let boot = Mesh(bootGeo, bootMat)
        boot.position.set(0.02, -0.16, 0.06)
        boot.rotation.z = -0.12
        if let foot = bones["foot\(side)"] { foot.add(boot); hero.boots[side] = boot }
    }
    // #5746: everything attached here casts
    rig.roll.traverse { if $0 is Mesh { $0.castShadow = true } }
    rig.hero = hero
    rig.board = board
    rig.armR = nil
    rig.legs = nil
}

// #883: the boot weld is solved, not posed: after the pose blend, pin each
// boot's underside onto the deck-top surface within a shallow press window.
// Tumble is exempt (poseRider never welds it).
private let WELD_HI = 0.0
private let WELD_LO = -0.045
private let BOOT_HALF = Vector3(0.15, 0.11, 0.23)
private func deckTop(_ x: Double) -> Double {
    let a = abs(x) / 0.89
    return 0.115 + 0.16 * pow(max(0, a - 0.62) / 0.38, 2)
}

func weldBoots(_ rig: RiderRig, _ hero: HeroRig) {
    let roll = rig.roll
    rig.root.updateMatrixWorld(force: true)
    let rollInv = roll.matrixWorld.inverted()
    for side in ["l", "r"] {
        guard let foot = hero.bones["foot\(side)"], let boot = hero.boots[side], let footParent = foot.parent else { continue }
        var low = Double.infinity, xs = 0.0
        // the deck-side underside must be found in ROLL space (#883)
        for i in 0..<8 {
            let v = Vector3(i & 1 != 0 ? BOOT_HALF.x : -BOOT_HALF.x, i & 2 != 0 ? BOOT_HALF.y : -BOOT_HALF.y, i & 4 != 0 ? BOOT_HALF.z : -BOOT_HALF.z)
                .applying(boot.matrixWorld).applying(rollInv)
            if v.y < low { low = v.y }
            xs += v.x
        }
        let cx = xs / 8
        let gap = low - deckTop(cx)
        let target = min(WELD_HI, max(WELD_LO, gap))
        let dy = target - gap
        if abs(dy) < 2e-3 || !dy.isFinite { continue }
        let below = roll.localToWorld(Vector3(cx, low, 0))
        let above = roll.localToWorld(Vector3(cx, low + dy, 0))
        let pInv = footParent.matrixWorld.inverted()
        foot.position = foot.position + (above.applying(pInv) - below.applying(pInv))
    }
}

// #967: named-grab hands are solved, not posed: after the pose blend (and the
// boot weld) the reach arm's wrist is FABRIK-solved onto the nose-edge band,
// 2-bone chain, in ROLL space. grabTail is exempt.
let REACH_ARM: [String: String] = ["grab": "l", "grabFlat": "l", "grabNose": "l", "grabSalis": "l", "grabIndy": "r", "grabMethod": "r"]
private let GRAB_BAND: [Double] = [-0.19, -0.095, 0, 0.095, 0.19]

private func nearestBand(_ W: Vector3) -> (t: Vector3?, best: Double) {
    var T: Vector3? = nil, best = Double.infinity
    for i in 0...10 {
        let x = 0.45 + (Double(i) / 10) * 0.44
        let top = 0.115 + 0.16 * pow(max(0, x / 0.89 - 0.62) / 0.38, 2)
        for z in GRAB_BAND {
            let dx = W.x - x, dy = W.y - top, dz = W.z - z
            let d = (dx * dx + dy * dy + dz * dz).squareRoot()
            if d < best { best = d; T = Vector3(x, top, z) }
        }
    }
    return (T, best)
}

func solveGrabHand(_ rig: RiderRig, _ hero: HeroRig, _ side: String) {
    let roll = rig.roll, root = rig.root
    guard let ua = hero.bones["upperarm\(side)"], let la = hero.bones["lowerarm\(side)"], let wr = hero.bones["wrist\(side)"] else { return }
    if hero.grabBase[side] == nil { hero.grabBase[side] = ua.position }
    let grabBase = hero.grabBase[side]!
    func rp(_ o: Object3D) -> Vector3 { roll.worldToLocal(o.getWorldPosition()) }
    var S = rp(ua), E = rp(la), W = rp(wr)
    let l1 = E.distanceTo(S), l2 = W.distanceTo(E)
    if l1 < 1e-3 || l2 < 1e-3 { return }
    let first = nearestBand(W)
    guard var T = first.t else { return }
    let best = first.best
    if best <= 0.06 { ua.position = grabBase; return }
    let maxR = (l1 + l2) * 0.99
    // #971: the back-cross grabs close the span with a SPINE SIDE-FLEX; gated on a real miss
    if best > 0.2, let spineB = hero.bones["spine"], let chestB = hero.bones["chest"] {
        let Os = rp(spineB)
        let toS = S - Os, toT = T - Os
        let lenS = toS.length, lenT = toT.length
        if lenS > 1e-3 && lenT > 1e-3 {
            let cosA = max(-1, min(1, toS.dot(toT) / (lenS * lenT)))
            let ang = min(1.0, acos(cosA))
            flexBoneInRoll(roll, spineB, toS, toT, ang * 0.42)
            flexBoneInRoll(roll, chestB, toS, toT, ang * 0.58)
            root.updateMatrixWorld(force: true)
            S = rp(ua); E = rp(la); W = rp(wr)
            if let t2 = nearestBand(W).t { T = t2 }
        }
    }
    // a snowboarder reaches the nose by DROPPING the shoulder: a capped slide,
    // rebased from the posed shoulder every frame so it can never accumulate
    let D0 = T.distanceTo(S)
    if D0 > maxR - 0.02 {
        let drop = min(0.24, D0 - maxR + 0.12)
        if drop > 1e-3, let p = ua.parent {
            let dest = roll.localToWorld((T - S).normalized() * drop + S)
            let origin = roll.localToWorld(S)
            ua.position = grabBase + (p.worldToLocal(dest) - p.worldToLocal(origin))
            root.updateMatrixWorld(force: true)
            S = rp(ua); E = rp(la); W = rp(wr)
        }
    }
    if T.distanceTo(S) > maxR { T = (T - S).normalized() * maxR + S }
    for _ in 0..<8 {
        W = T
        E = (E - W).normalized() * l2 + W
        E = (E - S).normalized() * l1 + S
        W = (W - E).normalized() * l2 + E
    }
    // bone quaternions live in the bone's PARENT space, the solved chain in ROLL space (#980)
    guard let upar = ua.parent else { return }
    let Sp = upar.worldToLocal(roll.localToWorld(S))
    let E0p = upar.worldToLocal(la.getWorldPosition())
    let Ep = upar.worldToLocal(roll.localToWorld(E))
    let d0 = (E0p - Sp).normalized(), d1 = (Ep - Sp).normalized()
    if d0.dot(d1) <= 0.99995 {
        ua.quaternion = Quaternion.fromUnitVectors(d0, d1).multiplied(ua.quaternion)
        root.updateMatrixWorld(force: true)
    }
    guard let par = la.parent else { return }
    let E2 = par.worldToLocal(roll.localToWorld(E))
    let W2 = par.worldToLocal(wr.getWorldPosition())
    let T2 = par.worldToLocal(roll.localToWorld(T))
    let a0 = (W2 - E2).normalized(), a1 = (T2 - E2).normalized()
    if a0.dot(a1) > 0.99995 { return }
    la.quaternion = Quaternion.fromUnitVectors(a0, a1).multiplied(la.quaternion)
}

// #971: rotate a bone by a roll-space axis/angle, expressed in the bone's parent space
func flexBoneInRoll(_ roll: Object3D, _ node: Object3D, _ fromV: Vector3, _ toV: Vector3, _ ang: Double) {
    let ax = fromV.cross(toV)
    if ax.dot(ax) < 1e-9 || abs(ang) < 1e-4 { return }
    guard let parent = node.parent else { return }
    let qRoll = Quaternion.axisAngle(ax.normalized(), ang)
    let rw = roll.getWorldQuaternion()
    let qw = rw.multiplied(qRoll).multiplied(rw.inverted())
    let pw = parent.getWorldQuaternion()
    node.quaternion = pw.inverted().multiplied(qw).multiplied(pw).multiplied(node.quaternion)
}

func blendHero(_ hero: HeroRig, _ pose: String, _ tick: Int) {
    if hero.pose != pose { hero.pose = pose; hero.cur = [:] }
    var t = hero.targets[pose]
    if pose == "stand", let ring = hero.idleRing {
        let ph = (Double(tick) / 60).truncatingRemainder(dividingBy: ring.duration) / ring.duration
        t = ring.frames[Int((ph * Double(ring.n)).rounded(.down)) % ring.n]
    }
    guard let table = t else { return }
    for (name, tgt) in table {
        guard let bone = hero.bones[name] else { continue }
        var c = hero.cur[name] ?? (p: bone.position, q: bone.quaternion)
        if let p = tgt.p { bone.position = Vector3.lerp(c.p, p, 0.32); c.p = bone.position }
        if let q = tgt.q { bone.quaternion = Quaternion.slerp(c.q, q, 0.32); c.q = bone.quaternion }
        hero.cur[name] = c
    }
}
