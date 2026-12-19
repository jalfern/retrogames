// The web side of `ssx-trace course`: every course's geometry helpers sampled
// down the whole run, its glade and scenery plan, and a few of sim.js's pure
// helpers, as raw double bit patterns. The sim reads terrainY/featureLift
// (the traces pin those); the renderer will read the rest (slopePos,
// sceneryPlan, chuteAt, outcropAt, openness), so they are pinned here.
import { buildCourse, buildWarmupCourse, COURSE_COUNT, terrainY, featureLift, chuteAt, expressAt, bankTurn, slopePos, openness, outcropAt, undulate, gapAt, gladeDefs, sceneryPlan, tournament, rotationName } from '../../../src/games/SSX/course.js'
import { makeGame, grabKindFor, GRAB_NAMES, fmtTime, flipDirFromTilt, bodyFromTilt } from '../../../src/games/SSX/sim.js'
const dv = new DataView(new ArrayBuffer(8))
const hex = (v) => { dv.setFloat64(0, v); return dv.getBigUint64(0).toString(16) }
let out = ''
const xs = [-11, -4, -2.5, -1.3, -0.6, 0, 0.31, 0.85, 1.2, 1.74, 4, 11]
for (let idx = 0; idx < COURSE_COUNT; idx++) {
    const c = buildCourse(idx)
    out += `course ${idx} ${c.name} ${c.theme} N ${c.N} finish ${c.finish} warm ${buildWarmupCourse(idx).finish} treeD ${hex(c.treeD)}\n`
    for (let k = 0; ; k++) {
        const s = -20 + k * 3.7
        if (s > c.length + 20) break
        const oc = outcropAt(c, s)
        const gp = gapAt(c, s)
        out += `s ${hex(s)} ${hex(openness(c, s))} ${oc.side} ${hex(oc.w)} ${hex(undulate(c, s))} ${gp ? hex(gp.s0) : 'null'}\n`
        for (const x of xs) {
            const p = slopePos(c, s, x)
            out += `${hex(terrainY(c, s, x))} ${hex(featureLift(c, s, x))} ${hex(chuteAt(c, s, x))} ${hex(expressAt(c, s, x))} ${hex(bankTurn(c, s, x))} ${hex(p.x)} ${hex(p.z)} ${hex(p.y)} ${hex(p.th)}\n`
        }
    }
    for (const gl of gladeDefs(c)) out += `glade ${hex(gl.s)} ${hex(gl.x)}\n`
    for (const p of sceneryPlan(c)) out += `prop ${p.id} ${hex(p.s)} ${hex(p.x)} ${hex(p.scale)} ${hex(p.rot)} ${p.orient} ${p.tint === null ? 'null' : hex(p.tint)}\n`
}
for (const seed of [-3, -2, -1, 0, 1, 2, 7, 2147483647, 2147483648, 4294967295, 4294967297]) {
    out += `tour ${seed} ${tournament(seed).join(',')} ${rotationName(seed)} rs ${makeGame('freeride', seed)._rs}\n`
}
for (const steer of [-1, -0.05, -0.051, 0, 1]) for (const f of [false, true]) for (const sc of [false, true]) for (const st of [false, true]) {
    out += `grab ${grabKindFor(steer, f, sc, st)} ${GRAB_NAMES[grabKindFor(steer, f, sc, st)]}\n`
}
for (const t of [-1, 0, 0.004, 9.999, 59.99, 60, 61.5, 83.456, 599.995, 3599.99]) out += `time ${fmtTime(t)}\n`
for (const ty of [-1, -0.5, -0.45, -0.4, 0, 0.4, 0.49, 0.5, 1]) { const b = bodyFromTilt(ty); out += `tilt ${flipDirFromTilt(ty)} ${b.tuck} ${b.scrub}\n` }
process.stdout.write(out)
