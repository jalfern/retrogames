// slice-88 mirror calibration: lagged-camera back-load ratio, K sweep
import * as P from '../src/games/GrindCity/park.js'

const K = Number(process.argv[2] ?? 0.10)

// crown with a chosen dwell-K, re-derived from park's own exports (dwell term swapped)
const qWith = (T, j, kD) => {
    const A = P.tourBreathAt(T[j]), B = P.tourBreathAt(T[j + 1])
    const wd = Math.hypot(B.x - A.x, B.z - A.z)
    return Math.max(P.TOUR_PEAK_MIN, Math.min(P.TOUR_PEAK_MAX,
        P.TOUR_ARC_PEAK + P.TOUR_PEAK_LEN_K * (wd / P.TOUR_LEN_REF - 1) + P.TOUR_PEAK_BEND_K * P.tourArcBendAt(T, j) + kD * (T[j + 1].dwell / P.TOUR_DWELL_REF - 1)))
}
// bell with explicit crown
const bell = (e, q) => Math.sin(Math.PI * Math.pow(e, Math.log(0.5) / Math.log(q)))

// mirror: camera chases the target pose with lag k per frame; lateral
// deviation off the leg chord, back-load ratio = mean(last half)/mean(first)
const mirror = (fps, pose) => {
    const dt = 1 / fps
    const ratios = []
    for (let sd = 0; sd < 24; sd++) {
        const T = P.tourPathAt(sd)
        for (let j = 0; j < T.length - 1; j++) {
            const A = P.tourBreathAt(T[j]), B = P.tourBreathAt(T[j + 1])
            const wd = Math.hypot(B.x - A.x, B.z - A.z) || 1
            const wxn = (B.x - A.x) / wd, wzn = (B.z - A.z) / wd
            let cx = A.x, cz = A.z
            const devs = []
            for (let e = dt / P.TOUR_FLY; e <= 1 + 1e-9; e += dt / P.TOUR_FLY) {
                const ec = Math.min(1, e)
                const p = pose(T, j, ec)
                cx += 0.45 * (p.x - cx); cz += 0.45 * (p.z - cz)
                devs.push({ e: ec, d: Math.abs((cx - A.x) * wzn - (cz - A.z) * wxn) })
            }
            const half = devs.filter((o) => o.e <= 1).length >> 1
            const fh = devs.slice(0, half), lh = devs.slice(half)
            const mn = (a) => a.reduce((t, o) => t + o.d, 0) / a.length
            ratios.push(mn(lh) / Math.max(1e-9, mn(fh)))
        }
    }
    return ratios
}

// pose with a given dwell-K: rebuild the fly pose with that crown (all else park's own)
const poseK = (kD) => (T, j, e) => {
    const q = qWith(T, j, kD)
    return P.tourFlyPoseAt(T, j, e, P.TOUR_DOLLY, q) // park may not take q; fallback below
}
// park's tourFlyPoseAt computes its own crown; mirror it here with the K swapped
const ampScale = (T, j) => P.TOUR_ARC_FLOOR + (1 - P.TOUR_ARC_FLOOR) * Math.min(1, P.tourArcBendAt(T, j) / P.TOUR_ARC_SHARP)
const poseK2 = (kD) => (T, j, e) => {
    const A = P.tourBreathAt(T[j]), B = P.tourBreathAt(T[j + 1])
    const q = qWith(T, j, kD)
    let wx = B.x - A.x, wz = B.z - A.z
    const wd = Math.hypot(wx, wz) || 1
    // sign, same chain as park
    const cr = (ax, az, bx, bz) => az * bx - ax * bz
    let sgn = 1
    if (j + 2 < T.length) { const C = P.tourBreathAt(T[j + 2]); const t = cr(wx, wz, C.x - A.x, C.z - A.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
    else if (j > 0) { const Pm = P.tourBreathAt(T[j - 1]); const t = cr(wx, wz, Pm.x - A.x, Pm.z - A.z); if (Math.abs(t) > 1e-6) sgn = t > 0 ? 1 : -1 }
    const b = bell(e, q)
    const px = wz / wd, pz = -wx / wd
    const amp = ampScale(T, j)
    const x = A.x + (B.x - A.x) * e + px * P.TOUR_ARC * b * sgn * amp
    const z = A.z + (B.z - A.z) * e + pz * P.TOUR_ARC * b * sgn * amp
    let y = A.y + (B.y - A.y) * e + P.TOUR_ARC_LIFT * b
    const fy = P.meshHeightAt(x, z) + P.TOUR_CLEAR
    if (y < fy) y = fy
    return { x, y, z }
}

const mn = (a) => a.reduce((t, v) => t + v, 0) / a.length
for (const kD of [0, 0.05, 0.08, 0.10, 0.12, 0.15, 0.20]) {
    const out = [`K=${kD.toFixed(2)}`]
    for (const fps of [10, 30, 60]) {
        const r = mirror(fps, poseK2(kD))
        out.push(`@${fps} mean=${mn(r).toFixed(3)} min=${Math.min(...r).toFixed(2)}`)
    }
    console.log(out.join('  '))
}
// crown stats at shipped K
const legs = []
for (let sd = 0; sd < 24; sd++) {
    const T = P.tourPathAt(sd)
    for (let j = 0; j < T.length - 1; j++) legs.push({ q: P.tourArcPeakAt(T, j), q87: qWith(T, j, 0), dw: T[j + 1].dwell })
}
const cs = new Set(legs.map((l) => l.q.toFixed(6)))
console.log(`TOUR_DWELL_REF=${P.TOUR_DWELL_REF.toFixed(4)} TOUR_LEN_REF=${P.TOUR_LEN_REF.toFixed(2)}`)
console.log(`crowns=${cs.size} spread=${(Math.max(...legs.map((l) => l.q)) - Math.min(...legs.map((l) => l.q))).toFixed(3)} atFloor=${legs.filter((l) => l.q <= 0.620000000001).length}/${legs.length} atCeil=${legs.filter((l) => l.q >= 0.719999999999).length}`)
const moved = legs.filter((l) => Math.abs(l.q - l.q87) > 1e-9)
console.log(`dwell moved ${moved.length}/${legs.length} legs; dwell range=[${Math.min(...legs.map((l) => l.dw)).toFixed(2)}..${Math.max(...legs.map((l) => l.dw)).toFixed(2)}]`)
void K; void poseK
