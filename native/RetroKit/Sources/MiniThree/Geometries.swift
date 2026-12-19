// MiniThree geometry generators beyond planes and boxes — three.js r180's
// CylinderGeometry / ConeGeometry / SphereGeometry / CircleGeometry /
// DodecahedronGeometry vertex for vertex (same order, normals and uvs), plus
// the BufferGeometry helpers a scene builder leans on (computeVertexNormals,
// toNonIndexed, rotateX). SSX is the first user.

import Foundation

extension BufferGeometry {
    /// three's computeVertexNormals: area-weighted face normals summed per
    /// vertex when indexed, one flat normal per triangle when not.
    public func computeVertexNormals() {
        guard let p = attributes["position"] else { return }
        let n = p.count
        var nor = [Float](repeating: 0, count: n * 3)
        func v(_ i: Int) -> SIMD3<Double> { SIMD3(Double(p.array[i * 3]), Double(p.array[i * 3 + 1]), Double(p.array[i * 3 + 2])) }
        func cross(_ a: SIMD3<Double>, _ b: SIMD3<Double>) -> SIMD3<Double> {
            SIMD3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
        }
        if let idx = index {
            var acc = [SIMD3<Double>](repeating: .zero, count: n)
            var i = 0
            while i + 2 < idx.count {
                let a = Int(idx[i]), b = Int(idx[i + 1]), c = Int(idx[i + 2])
                let pA = v(a), pB = v(b), pC = v(c)
                let cb = cross(pC - pB, pA - pB)
                acc[a] += cb; acc[b] += cb; acc[c] += cb
                i += 3
            }
            for k in 0..<n {
                let l = (acc[k] * acc[k]).sum().squareRoot()
                let u = l > 0 ? acc[k] / l : acc[k]
                nor[k * 3] = Float(u.x); nor[k * 3 + 1] = Float(u.y); nor[k * 3 + 2] = Float(u.z)
            }
        } else {
            var i = 0
            while i + 2 < n {
                let pA = v(i), pB = v(i + 1), pC = v(i + 2)
                let cb = cross(pC - pB, pA - pB)
                let l = (cb * cb).sum().squareRoot()
                let u = l > 0 ? cb / l : cb
                for k in 0..<3 { nor[(i + k) * 3] = Float(u.x); nor[(i + k) * 3 + 1] = Float(u.y); nor[(i + k) * 3 + 2] = Float(u.z) }
                i += 3
            }
        }
        setAttribute("normal", BufferAttribute(nor, 3))
    }

    /// three's toNonIndexed: every attribute expanded through the index
    public func toNonIndexed() -> BufferGeometry {
        guard let idx = index else { return self }
        let g = BufferGeometry()
        for (name, a) in attributes {
            var out = [Float](); out.reserveCapacity(idx.count * a.itemSize)
            for i in idx { let o = Int(i) * a.itemSize; out.append(contentsOf: a.array[o..<(o + a.itemSize)]) }
            g.setAttribute(name, BufferAttribute(out, a.itemSize))
        }
        return g
    }

    /// what `flatShading: true` draws: per-face normals (de-indexed)
    public func flatShaded() -> BufferGeometry {
        let g = toNonIndexed()
        if g === self { g.index = nil }
        g.computeVertexNormals()
        return g
    }

    /// three's rotateX: bakes the rotation into position and normal
    public func rotateX(_ angle: Double) {
        let c = Float(cos(angle)), s = Float(sin(angle))
        for name in ["position", "normal"] {
            guard let a = attributes[name] else { continue }
            for i in 0..<a.count {
                let y = a.array[i * 3 + 1], z = a.array[i * 3 + 2]
                a.array[i * 3 + 1] = y * c - z * s
                a.array[i * 3 + 2] = y * s + z * c
            }
            a.needsUpdate()
        }
    }
}

/// three's CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, heightSegments, openEnded)
public func CylinderGeometry(_ radiusTop: Double = 1, _ radiusBottom: Double = 1, _ height: Double = 1, _ radialSegments: Int = 32, _ heightSegments: Int = 1, _ openEnded: Bool = false, _ thetaStart: Double = 0, _ thetaLength: Double = .pi * 2) -> BufferGeometry {
    var pos: [Float] = [], nor: [Float] = [], uv: [Float] = [], idx: [UInt32] = []
    var index = 0
    let halfHeight = height / 2
    // generateTorso
    do {
        let slope = (radiusBottom - radiusTop) / height
        var rows: [[Int]] = []
        for y in 0...heightSegments {
            var row: [Int] = []
            let v = Double(y) / Double(heightSegments)
            let radius = v * (radiusBottom - radiusTop) + radiusTop
            for x in 0...radialSegments {
                let u = Double(x) / Double(radialSegments)
                let theta = u * thetaLength + thetaStart
                let sinTheta = sin(theta), cosTheta = cos(theta)
                pos += [Float(radius * sinTheta), Float(-v * height + halfHeight), Float(radius * cosTheta)]
                let n = Vector3(sinTheta, slope, cosTheta).normalized()
                nor += [Float(n.x), Float(n.y), Float(n.z)]
                uv += [Float(u), Float(1 - v)]
                row.append(index); index += 1
            }
            rows.append(row)
        }
        for x in 0..<radialSegments {
            for y in 0..<heightSegments {
                let a = UInt32(rows[y][x]), b = UInt32(rows[y + 1][x]), c = UInt32(rows[y + 1][x + 1]), d = UInt32(rows[y][x + 1])
                if radiusTop > 0 || y != 0 { idx += [a, b, d] }
                if radiusBottom > 0 || y != heightSegments - 1 { idx += [b, c, d] }
            }
        }
    }
    func generateCap(_ top: Bool) {
        let centerIndexStart = index
        let radius = top ? radiusTop : radiusBottom
        let sign = top ? 1.0 : -1.0
        for _ in 1...radialSegments {
            pos += [0, Float(halfHeight * sign), 0]; nor += [0, Float(sign), 0]; uv += [0.5, 0.5]
            index += 1
        }
        let centerIndexEnd = index
        for x in 0...radialSegments {
            let u = Double(x) / Double(radialSegments)
            let theta = u * thetaLength + thetaStart
            let cosTheta = cos(theta), sinTheta = sin(theta)
            pos += [Float(radius * sinTheta), Float(halfHeight * sign), Float(radius * cosTheta)]
            nor += [0, Float(sign), 0]
            uv += [Float(cosTheta * 0.5 + 0.5), Float(sinTheta * 0.5 * sign + 0.5)]
            index += 1
        }
        for x in 0..<radialSegments {
            let c = UInt32(centerIndexStart + x), i = UInt32(centerIndexEnd + x)
            if top { idx += [i, i + 1, c] } else { idx += [i + 1, i, c] }
        }
    }
    if !openEnded {
        if radiusTop > 0 { generateCap(true) }
        if radiusBottom > 0 { generateCap(false) }
    }
    let g = BufferGeometry()
    g.setAttribute("position", BufferAttribute(pos, 3)); g.setAttribute("normal", BufferAttribute(nor, 3)); g.setAttribute("uv", BufferAttribute(uv, 2))
    g.setIndex(idx)
    return g
}

/// three's ConeGeometry(radius, height, radialSegments, heightSegments, openEnded)
public func ConeGeometry(_ radius: Double = 1, _ height: Double = 1, _ radialSegments: Int = 32, _ heightSegments: Int = 1, _ openEnded: Bool = false) -> BufferGeometry {
    CylinderGeometry(0, radius, height, radialSegments, heightSegments, openEnded)
}

/// three's SphereGeometry(radius, widthSegments, heightSegments)
public func SphereGeometry(_ radius: Double = 1, _ widthSegments: Int = 32, _ heightSegments: Int = 16) -> BufferGeometry {
    let ws = max(3, widthSegments), hs = max(2, heightSegments)
    var pos: [Float] = [], nor: [Float] = [], uv: [Float] = [], idx: [UInt32] = []
    var grid: [[Int]] = []
    var index = 0
    for iy in 0...hs {
        var row: [Int] = []
        let v = Double(iy) / Double(hs)
        var uOffset = 0.0
        if iy == 0 { uOffset = 0.5 / Double(ws) } else if iy == hs { uOffset = -0.5 / Double(ws) }
        for ix in 0...ws {
            let u = Double(ix) / Double(ws)
            let x = -radius * cos(u * .pi * 2) * sin(v * .pi)
            let y = radius * cos(v * .pi)
            let z = radius * sin(u * .pi * 2) * sin(v * .pi)
            pos += [Float(x), Float(y), Float(z)]
            let n = Vector3(x, y, z).normalized()
            nor += [Float(n.x), Float(n.y), Float(n.z)]
            uv += [Float(u + uOffset), Float(1 - v)]
            row.append(index); index += 1
        }
        grid.append(row)
    }
    for iy in 0..<hs {
        for ix in 0..<ws {
            let a = UInt32(grid[iy][ix + 1]), b = UInt32(grid[iy][ix]), c = UInt32(grid[iy + 1][ix]), d = UInt32(grid[iy + 1][ix + 1])
            if iy != 0 { idx += [a, b, d] }
            if iy != hs - 1 { idx += [b, c, d] }
        }
    }
    let g = BufferGeometry()
    g.setAttribute("position", BufferAttribute(pos, 3)); g.setAttribute("normal", BufferAttribute(nor, 3)); g.setAttribute("uv", BufferAttribute(uv, 2))
    g.setIndex(idx)
    return g
}

/// three's CircleGeometry(radius, segments)
public func CircleGeometry(_ radius: Double = 1, _ segments: Int = 32) -> BufferGeometry {
    let segs = max(3, segments)
    var pos: [Float] = [0, 0, 0], nor: [Float] = [0, 0, 1], uv: [Float] = [0.5, 0.5], idx: [UInt32] = []
    for s in 0...segs {
        let seg = Double(s) / Double(segs) * .pi * 2
        let x = radius * cos(seg), y = radius * sin(seg)
        pos += [Float(x), Float(y), 0]; nor += [0, 0, 1]
        uv += [Float((x / radius + 1) / 2), Float((y / radius + 1) / 2)]
    }
    for i in 1...segs { idx += [UInt32(i), UInt32(i + 1), 0] }
    let g = BufferGeometry()
    g.setAttribute("position", BufferAttribute(pos, 3)); g.setAttribute("normal", BufferAttribute(nor, 3)); g.setAttribute("uv", BufferAttribute(uv, 2))
    g.setIndex(idx)
    return g
}

/// three's DodecahedronGeometry(radius, 0): PolyhedronGeometry at detail 0 —
/// non-indexed, flat normals (computeVertexNormals)
public func DodecahedronGeometry(_ radius: Double = 1) -> BufferGeometry {
    let t = (1 + 5.0.squareRoot()) / 2, r = 1 / t
    let vertices: [Double] = [
        -1, -1, -1, -1, -1, 1, -1, 1, -1, -1, 1, 1, 1, -1, -1, 1, -1, 1, 1, 1, -1, 1, 1, 1,
        0, -r, -t, 0, -r, t, 0, r, -t, 0, r, t,
        -r, -t, 0, -r, t, 0, r, -t, 0, r, t, 0,
        -t, 0, -r, t, 0, -r, -t, 0, r, t, 0, r,
    ]
    let indices = [
        3, 11, 7, 3, 7, 15, 3, 15, 13, 7, 19, 17, 7, 17, 6, 7, 6, 15, 17, 4, 8, 17, 8, 10, 17, 10, 6,
        8, 0, 16, 8, 16, 2, 8, 2, 10, 0, 12, 1, 0, 1, 18, 0, 18, 16, 6, 10, 2, 6, 2, 13, 6, 13, 15,
        2, 16, 18, 2, 18, 3, 2, 3, 13, 18, 1, 9, 18, 9, 11, 18, 11, 3, 4, 14, 12, 4, 12, 0, 4, 0, 8,
        11, 9, 5, 11, 5, 19, 11, 19, 7, 19, 5, 14, 19, 14, 4, 19, 4, 17, 1, 12, 14, 1, 14, 5, 1, 5, 9,
    ]
    var pos: [Float] = [], uv: [Float] = []
    for i in indices {
        let v = Vector3(vertices[i * 3], vertices[i * 3 + 1], vertices[i * 3 + 2]).normalized() * radius
        pos += [Float(v.x), Float(v.y), Float(v.z)]
        uv += [0, 0]
    }
    let g = BufferGeometry()
    g.setAttribute("position", BufferAttribute(pos, 3)); g.setAttribute("uv", BufferAttribute(uv, 2))
    g.computeVertexNormals()
    return g
}
