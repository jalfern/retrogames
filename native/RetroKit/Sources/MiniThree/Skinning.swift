// MiniThree skinning and keyframe clips — what three's SkinnedMesh / Skeleton
// / AnimationClip give a glTF character, cut to what a posed rig needs:
//   - SkinnedMesh: bones + inverse bind matrices + four joint weights a vertex.
//     The skin is applied on the CPU: every render() rewrites the mesh's
//     position / normal attributes from the bones' world matrices (three does
//     the same sum in its vertex shader), so the colour pass and the shadow
//     pass both draw the posed body with the ordinary mesh pipeline.
//   - KeyframeTrack / AnimationClip: glTF samplers (LINEAR and STEP) that can
//     be sampled at a time, as KeyframeTrack.createInterpolant().evaluate(t).
//     There is no AnimationMixer: a game samples the clips it wants.
// SSX's hero rider is the first user.

import Foundation
import simd

public final class SkinnedMesh: Mesh {
    /// skeleton.bones / skeleton.boneInverses (index = the glTF skin's joint slot)
    public var bones: [Object3D] = []
    public var boneInverses: [Matrix4] = []
    /// geometry.attributes.skinIndex / skinWeight, four a vertex
    public private(set) var skinIndex: [UInt16]
    public private(set) var skinWeight: [Float]
    /// the bind-pose vertices the skin is applied to
    public let bindPosition: [Float]
    public let bindNormal: [Float]?

    public init(_ geometry: BufferGeometry, _ material: Material, skinIndex: [UInt16], skinWeight: [Float]) {
        self.skinIndex = skinIndex
        self.skinWeight = skinWeight
        bindPosition = geometry.attributes["position"]?.array ?? []
        bindNormal = geometry.attributes["normal"]?.array
        super.init(geometry, material)
    }

    /// SkinnedMesh.normalizeSkinWeights (manhattan length, as three)
    public func normalizeSkinWeights() {
        for i in 0..<(skinWeight.count / 4) {
            let o = i * 4
            let s = abs(skinWeight[o]) + abs(skinWeight[o + 1]) + abs(skinWeight[o + 2]) + abs(skinWeight[o + 3])
            if s.isFinite && s > 0 { for k in 0..<4 { skinWeight[o + k] /= s } }
            else { skinWeight[o] = 1; skinWeight[o + 1] = 0; skinWeight[o + 2] = 0; skinWeight[o + 3] = 0 }
        }
    }

    /// Apply the skin from the bones' current world matrices ("attached" bind
    /// mode: the result is this mesh's local space, so its own transform still
    /// places it). The renderer calls this for every visible skinned mesh.
    public func updateSkin() {
        guard let pos = geometry.attributes["position"], bones.count == boneInverses.count, !bones.isEmpty else { return }
        let inv = matrixWorld.inverted()
        let mats: [simd_float4x4] = (0..<bones.count).map { (inv * bones[$0].matrixWorld * boneInverses[$0]).f }
        let n = min(bindPosition.count / 3, skinIndex.count / 4)
        let nor = geometry.attributes["normal"]
        let nb = mats.count
        for i in 0..<n {
            let p = SIMD4<Float>(bindPosition[i * 3], bindPosition[i * 3 + 1], bindPosition[i * 3 + 2], 1)
            var acc = SIMD4<Float>(), nacc = SIMD4<Float>()
            var nv = SIMD4<Float>()
            if let bn = bindNormal { nv = SIMD4(bn[i * 3], bn[i * 3 + 1], bn[i * 3 + 2], 0) }
            for k in 0..<4 {
                let w = skinWeight[i * 4 + k]
                if w == 0 { continue }
                let b = Int(skinIndex[i * 4 + k])
                if b >= nb { continue }
                acc += (mats[b] * p) * w
                nacc += (mats[b] * nv) * w
            }
            pos.array[i * 3] = acc.x; pos.array[i * 3 + 1] = acc.y; pos.array[i * 3 + 2] = acc.z
            if let na = nor {
                let l = (nacc.x * nacc.x + nacc.y * nacc.y + nacc.z * nacc.z).squareRoot()
                let s: Float = l > 0 ? 1 / l : 1
                na.array[i * 3] = nacc.x * s; na.array[i * 3 + 1] = nacc.y * s; na.array[i * 3 + 2] = nacc.z * s
            }
        }
        pos.needsUpdate()
        nor?.needsUpdate()
    }

    /// clone: its own vertex buffers (the skin rewrites them), the same bones
    /// until cloneSkinned() rebinds them to the cloned skeleton
    public override func cloneSelf() -> Object3D {
        let g = BufferGeometry()
        for (k, a) in geometry.attributes {
            g.setAttribute(k, k == "position" || k == "normal" ? BufferAttribute(a.array, a.itemSize) : a)
        }
        if let pa = g.attributes["position"] { pa.array = bindPosition }
        if let na = g.attributes["normal"], let bn = bindNormal { na.array = bn }
        g.index = geometry.index
        g.drawRange = geometry.drawRange
        let o = SkinnedMesh(g, material, skinIndex: skinIndex, skinWeight: skinWeight)
        o.bones = bones; o.boneInverses = boneInverses
        copyBase(to: o)
        return o
    }
}

/// three's SkeletonUtils.clone: a deep clone whose skinned meshes are bound to
/// the cloned bones (plain clone() would leave them driving the source rig)
public func cloneSkinned(_ source: Object3D) -> Object3D {
    let dst = source.clone(true)
    var map: [ObjectIdentifier: Object3D] = [:]
    func pair(_ a: Object3D, _ b: Object3D) {
        map[ObjectIdentifier(a)] = b
        for (ca, cb) in zip(a.children, b.children) { pair(ca, cb) }
    }
    pair(source, dst)
    dst.traverse { o in
        guard let sk = o as? SkinnedMesh else { return }
        sk.bones = sk.bones.map { map[ObjectIdentifier($0)] ?? $0 }
    }
    return dst
}

/// One glTF animation channel: a node's position, quaternion or scale over time
public final class KeyframeTrack {
    /// the target node's index in the glTF and its name as the file spells it
    public let node: Int
    public let nodeName: String
    /// "position" | "quaternion" | "scale" (three's property names)
    public let path: String
    public let times: [Float]
    public let values: [Float]
    public let itemSize: Int
    public let step: Bool
    public init(node: Int, nodeName: String, path: String, times: [Float], values: [Float], itemSize: Int, step: Bool) {
        self.node = node; self.nodeName = nodeName; self.path = path
        self.times = times; self.values = values; self.itemSize = itemSize; self.step = step
    }

    /// createInterpolant().evaluate(t): clamped to the first / last key;
    /// vectors lerp, quaternions slerp. Values come back at Float precision,
    /// as three's Float32Array result buffer holds them.
    public func evaluate(_ t: Double) -> [Double] {
        let n = times.count
        guard n > 0, values.count >= n * itemSize else { return [Double](repeating: 0, count: itemSize) }
        func sample(_ i: Int) -> [Double] { (0..<itemSize).map { Double(values[i * itemSize + $0]) } }
        if n == 1 || t < Double(times[0]) { return sample(0) }
        if t >= Double(times[n - 1]) { return sample(n - 1) }
        // the interval [i0, i1) holding t
        var lo = 0, hi = n - 1
        while hi - lo > 1 { let mid = (lo + hi) / 2; if t < Double(times[mid]) { hi = mid } else { lo = mid } }
        let t0 = Double(times[lo]), t1 = Double(times[hi])
        if step || t1 <= t0 { return sample(lo) }
        let a = (t - t0) / (t1 - t0)
        let v0 = sample(lo), v1 = sample(hi)
        var out: [Double]
        if path == "quaternion" && itemSize == 4 {
            let q = Quaternion.slerp(Quaternion(v0[0], v0[1], v0[2], v0[3]), Quaternion(v1[0], v1[1], v1[2], v1[3]), a)
            out = [q.x, q.y, q.z, q.w]
        } else {
            out = (0..<itemSize).map { v0[$0] * (1 - a) + v1[$0] * a }
        }
        return out.map { Double(Float($0)) }
    }
}

public final class AnimationClip {
    public let name: String
    public let tracks: [KeyframeTrack]
    /// the last key of the longest track
    public let duration: Double
    public init(name: String, tracks: [KeyframeTrack]) {
        self.name = name; self.tracks = tracks
        duration = tracks.reduce(0.0) { max($0, Double($1.times.last ?? 0)) }
    }
}

/// What GLTFLoader.parseGLTF returns: three's { scene, animations }, plus the
/// built object for every glTF node index (nil when the node was not reached)
public struct GLTF {
    public let scene: Group
    public let animations: [AnimationClip]
    public let nodes: [Object3D?]
}

/// three's Box3().setFromObject(root) as three computes it (precise = false):
/// each mesh's own bounding box — a SkinnedMesh's is over its vertices in the
/// current pose — is carried to world space by its eight corners, so a rotated
/// part contributes a looser box than its vertices would.
public func box3FromSkinnedObject(_ root: Object3D) -> (min: Vector3, max: Vector3) {
    root.updateWorldMatrix(updateParents: true, updateChildren: true)
    var lo = Vector3(.infinity, .infinity, .infinity), hi = Vector3(-.infinity, -.infinity, -.infinity)
    root.traverse { o in
        guard let m = o as? Mesh, (m.geometry.attributes["position"]?.count ?? 0) > 0 else { return }
        (m as? SkinnedMesh)?.updateSkin()
        let b = m.geometry.boundingBox()
        for i in 0..<8 {
            let v = Vector3(i & 1 != 0 ? b.max.x : b.min.x, i & 2 != 0 ? b.max.y : b.min.y, i & 4 != 0 ? b.max.z : b.min.z).applying(m.matrixWorld)
            lo = Vector3(min(lo.x, v.x), min(lo.y, v.y), min(lo.z, v.z)); hi = Vector3(max(hi.x, v.x), max(hi.y, v.y), max(hi.z, v.z))
        }
    }
    return (lo, hi)
}
