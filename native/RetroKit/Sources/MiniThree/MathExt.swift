// MiniThree math helpers beyond the first port's needs — three.js r180's
// Vector3 / Quaternion / Color / Object3D routines a posed rig and a chase
// camera use (lerp, slerp, setFromUnitVectors, localToWorld…). SSX is the
// first user.

import Foundation

extension Vector3 {
    public func distanceTo(_ v: Vector3) -> Double { (self - v).length }
    /// lerpVectors(a, b, t)
    public static func lerp(_ a: Vector3, _ b: Vector3, _ t: Double) -> Vector3 {
        Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
    }
    public mutating func lerp(_ v: Vector3, _ t: Double) { self = Vector3.lerp(self, v, t) }
    /// applyQuaternion
    public func applying(_ q: Quaternion) -> Vector3 {
        let tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x)
        return Vector3(x + q.w * tx + q.y * tz - q.z * ty, y + q.w * ty + q.z * tx - q.x * tz, z + q.w * tz + q.x * ty - q.y * tx)
    }
}

extension Quaternion {
    public var length: Double { (x * x + y * y + z * z + w * w).squareRoot() }
    public func normalized() -> Quaternion {
        let l = length
        return l == 0 ? Quaternion() : Quaternion(x / l, y / l, z / l, w / l)
    }
    /// invert (unit quaternions: the conjugate)
    public func inverted() -> Quaternion { Quaternion(-x, -y, -z, w) }
    public func dot(_ q: Quaternion) -> Double { x * q.x + y * q.y + z * q.z + w * q.w }

    /// slerpQuaternions(a, b, t) — three r180's Quaternion.slerp
    public static func slerp(_ qa: Quaternion, _ qb: Quaternion, _ t: Double) -> Quaternion {
        if t == 0 { return qa }
        if t == 1 { return qb }
        let x = qa.x, y = qa.y, z = qa.z, w = qa.w
        var cosHalfTheta = w * qb.w + x * qb.x + y * qb.y + z * qb.z
        var b = qb
        if cosHalfTheta < 0 { b = Quaternion(-qb.x, -qb.y, -qb.z, -qb.w); cosHalfTheta = -cosHalfTheta }
        if cosHalfTheta >= 1.0 { return qa }
        let sqrSinHalfTheta = 1.0 - cosHalfTheta * cosHalfTheta
        if sqrSinHalfTheta <= Double.ulpOfOne {
            let s = 1 - t
            return Quaternion(s * x + t * b.x, s * y + t * b.y, s * z + t * b.z, s * w + t * b.w).normalized()
        }
        let sinHalfTheta = sqrSinHalfTheta.squareRoot()
        let halfTheta = atan2(sinHalfTheta, cosHalfTheta)
        let ratioA = sin((1 - t) * halfTheta) / sinHalfTheta, ratioB = sin(t * halfTheta) / sinHalfTheta
        return Quaternion(x * ratioA + b.x * ratioB, y * ratioA + b.y * ratioB, z * ratioA + b.z * ratioB, w * ratioA + b.w * ratioB)
    }

    /// setFromUnitVectors(vFrom, vTo)
    public static func fromUnitVectors(_ vFrom: Vector3, _ vTo: Vector3) -> Quaternion {
        var r = vFrom.dot(vTo) + 1
        var q: Quaternion
        if r < 1e-8 {
            r = 0
            if abs(vFrom.x) > abs(vFrom.z) { q = Quaternion(-vFrom.y, vFrom.x, 0, r) }
            else { q = Quaternion(0, -vFrom.z, vFrom.y, r) }
        } else {
            let c = vFrom.cross(vTo)
            q = Quaternion(c.x, c.y, c.z, r)
        }
        return q.normalized()
    }
}

extension Color {
    /// lerp(color, alpha) in the working space
    public func lerp(_ c: Color, _ a: Double) -> Color { Color(r: r + (c.r - r) * a, g: g + (c.g - g) * a, b: b + (c.b - b) * a) }
    /// multiply(color)
    public func multiplied(_ c: Color) -> Color { Color(r: r * c.r, g: g * c.g, b: b * c.b) }
}

extension Object3D {
    /// localToWorld / worldToLocal against the current matrixWorld (call
    /// updateMatrixWorld / updateWorldMatrix first, as in three)
    public func localToWorld(_ v: Vector3) -> Vector3 { v.applying(matrixWorld) }
    public func worldToLocal(_ v: Vector3) -> Vector3 { v.applying(matrixWorld.inverted()) }
    /// getWorldPosition (updates this node's world matrix chain first)
    public func getWorldPosition() -> Vector3 {
        updateWorldMatrix(updateParents: true, updateChildren: false)
        return Vector3.fromMatrixPosition(matrixWorld)
    }
    /// getWorldQuaternion
    public func getWorldQuaternion() -> Quaternion {
        updateWorldMatrix(updateParents: true, updateChildren: false)
        return matrixWorld.decompose().1
    }
}
