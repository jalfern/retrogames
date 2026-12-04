// Slice-95 probe (throwaway): chord axis lin → reciprocal-saturating.
// Measures repaint, floor-pin set identity, sign, compression, reciprocity,
// ceiling, tangent over seeds 0..23 × every tour leg, pre-clamp.
import {
    tourPathAt, tourBreathAt, tourArcBendAt, tourWordShare, SESSIONS,
    TOUR_LEN_REF, TOUR_DWELL_REF, TOUR_ARC_PEAK,
    TOUR_PEAK_LEN_K, TOUR_PEAK_BEND_K, TOUR_PEAK_DWELL_K,
    TOUR_PEAK_MIN, TOUR_PEAK_MAX, TOUR_DOLLY,
} from '../src/games/GrindCity/park.js'

const sh = (d) => tourWordShare(d)
const sat = (wd) => (wd - TOUR_LEN_REF) / (wd + TOUR_LEN_REF)

let total = 0, repaint = 0, maxD = 0, maxAt = null
let signBad = 0, compBad = 0, monoBad = 0
const pinOld = new Set(), pinNew = new Set()
const margins = []   // how far above MIN the pinned legs sit under the NEW form
let chordMin = Infinity, chordMax = 0
for (let li = 0; li < SESSIONS.length; li++) {
    const T = tourPathAt(li)
    for (let j = 0; j < T.length - 1; j++) {
        const A = tourBreathAt(T[j], TOUR_DOLLY), B = tourBreathAt(T[j + 1], TOUR_DOLLY)
        const wd = Math.hypot(B.x - A.x, B.z - A.z)
        chordMin = Math.min(chordMin, wd); chordMax = Math.max(chordMax, wd)
        const bend = tourArcBendAt(T, j, TOUR_DOLLY)
        const base = TOUR_ARC_PEAK
            + TOUR_PEAK_BEND_K * bend
            + TOUR_PEAK_DWELL_K * (sh(T[j + 1].dwell) - sh(TOUR_DWELL_REF))
            + TOUR_PEAK_DWELL_K * (sh(T[j].dwell) - sh(TOUR_DWELL_REF))
        const oldSum = base + TOUR_PEAK_LEN_K * (wd / TOUR_LEN_REF - 1)
        const newSum = base + TOUR_PEAK_LEN_K * sat(wd)
        total++
        const d = Math.abs(newSum - oldSum)
        if (d > 1e-12) repaint++
        if (d > maxD) { maxD = d; maxAt = { li, j, wd, r: wd / TOUR_LEN_REF } }
        if (oldSum <= TOUR_PEAK_MIN) pinOld.add(`${li}:${j}`)
        if (newSum <= TOUR_PEAK_MIN) { pinNew.add(`${li}:${j}`); margins.push(TOUR_PEAK_MIN - newSum) }
        // sign law: chord term sign == sign(wd − median)
        if (Math.sign(newSum - base) !== Math.sign(wd - TOUR_LEN_REF)) signBad++
        // compression: |sat| < |r−1| strictly off median
        const r = wd / TOUR_LEN_REF
        if (Math.abs(r - 1) > 1e-9 && !(Math.abs(sat(wd)) < Math.abs(r - 1))) compBad++
        // monotone synthetic: at equal base, longer chord never lower (sampled)
        for (const k of [0.5, 2]) {
            const s1 = base + TOUR_PEAK_LEN_K * sat(wd * k)
            const s2 = base + TOUR_PEAK_LEN_K * sat(wd * k * 1.01)
            if (s2 < s1 - 1e-12) monoBad++
        }
    }
}
// reciprocity: chord 2m vs m/2 exact mirrors
const rec = Math.abs(sat(2 * TOUR_LEN_REF) + sat(TOUR_LEN_REF / 2)) < 1e-12
// tangent at median: slope of LEN_K·sat vs linear, per metre
const eps = 1e-6
const tanhSlope = (TOUR_PEAK_LEN_K * (sat(TOUR_LEN_REF + eps) - sat(TOUR_LEN_REF - eps)) / (2 * eps))
const linSlope = TOUR_PEAK_LEN_K / TOUR_LEN_REF
const worstMargin = margins.length ? Math.max(...margins) : 0
const setDiff = [...pinOld].filter((k) => !pinNew.has(k)).concat([...pinNew].filter((k) => !pinOld.has(k)))
console.log(JSON.stringify({
    total, repaint, maxD, maxAt,
    chordMin: +chordMin.toFixed(2), chordMax: +chordMax.toFixed(2), median: +TOUR_LEN_REF.toFixed(2),
    pinOld: pinOld.size, pinNew: pinNew.size, setDiff, worstMargin,
    signBad, compBad, monoBad, rec,
    tangentRatio: +(tanhSlope / linSlope).toFixed(4),
    ceiling: +(TOUR_PEAK_LEN_K * Math.abs(sat(1e6 * TOUR_LEN_REF))).toFixed(4),
}, null, 1))
