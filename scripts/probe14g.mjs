// probe14g.mjs — the full dynamics of one miss: seed 7 sunny TUNDRA gate 3.
// Dump the window while g3 is pending: position in the gate's tangent frame
// (along/lateral/correctness), heading, speed, the pad's target point and
// steer/strain/throttle recomputed PURELY (rivalPad draws rand() — calling it
// here would shift the stream and fabricate the race), sea height, readSea.
import { makeGame, step, autoPad, readSea, READ_REF, READ_GAIN } from '../src/games/TidalRush/sim.js'
import { heightAt } from '../src/games/TidalRush/water.js'

const gs = makeGame(7, 'sunny')
const c = gs.crafts[2] // TUNDRA
const gi = 3
const g = gs.course.gates[gi]
const lat = { x: g.tangent.z, z: -g.tangent.x }
const want = g.color === 'red' ? -1 : 1
console.log(`gate ${gi} ${g.color} at (${g.x.toFixed(1)}, ${g.z.toFixed(1)}) tangent (${g.tangent.x.toFixed(2)}, ${g.tangent.z.toFixed(2)}) lat (${lat.x.toFixed(2)}, ${lat.z.toFixed(2)})`)
const off = (g.color === 'red' ? 1 : -1) * (c.id === 1 ? 2.3 : 3.6)
console.log(`TUNDRA aim: buoy + lat*(${off.toFixed(1)}) = (${(g.x + lat.x * off).toFixed(1)}, ${(g.z + lat.z * off).toFixed(1)})`)

const mem = gs.crafts.map((x) => x.judged.slice())
const rows = []
let tick = 0
let done = false
while (tick < 240 * 60 && !done) {
    step(gs, autoPad(gs))
    tick++
    if (mem[2][gi] === 0 && c.judged[gi] !== 0) { done = true; break }
    mem[2] = c.judged.slice()
    const np = c.judged.findIndex((j) => j === 0)
    if (np !== gi) { rows.length = 0; continue }
    const dx = c.x - g.x, dz = c.z - g.z
    const along = g.tangent.x * dx + g.tangent.z * dz
    const lateral = lat.x * dx + lat.z * dz
    const strain = Math.min(0, Math.max(-1, readSea(gs, c) / READ_REF))
    const tt = gs.course.gates[np]
    const tlat = { x: tt.tangent.z, z: -tt.tangent.x }
    const toff = (tt.color === 'red' ? 1 : -1) * (c.id === 1 ? 2.3 : 3.6)
    const tx = tt.x + tlat.x * toff, tz = tt.z + tlat.z * toff
    const wantH = Math.atan2(tx - c.x, tz - c.z)
    let d = wantH - c.heading
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    let steer = Math.max(-1, Math.min(1, d / 0.55))
    steer = Math.max(-1, Math.min(1, steer * (1 + strain * READ_GAIN * c.skill)))
    const corner = Math.abs(d) > 0.5 && c.speed > 11 ? 0.55 : 1
    const thr = corner * c.skill // jitter omitted: ±0.01, no rand draw here
    rows.push({
        t: +(tick / 60).toFixed(2), along: +along.toFixed(1), lat: +lateral.toFixed(1),
        corr: +(-want * lateral).toFixed(1),
        hdg: +c.heading.toFixed(2), spd: +c.speed.toFixed(1),
        tgt: np, tdist: +Math.hypot(tx - c.x, tz - c.z).toFixed(1),
        steer: +steer.toFixed(2), thr: +thr.toFixed(2),
        strain: +strain.toFixed(2), sea: +heightAt(c.x, c.z, gs.t, gs.seaCur).toFixed(2),
        air: c.airborne ? 1 : 0, pen: +c.penalty.toFixed(1),
    })
    if (rows.length > 150) rows.shift()
}

console.log(`\njudged ${c.judged[gi] === -1 ? 'MISS' : 'CLEAN'} at t=${(tick / 60).toFixed(2)}s; last ${rows.length} ticks while g3 pending:`)
console.log('    t   along    lat  corr   hdg   spd  tgt  tdist steer  thr strain  sea air pen')
for (const r of rows.filter((_, i) => i % 6 === 0 || i === rows.length - 1)) {
    console.log(`${String(r.t).padStart(6)} ${String(r.along).padStart(6)} ${String(r.lat).padStart(6)} ${String(r.corr).padStart(6)} ${String(r.hdg).padStart(6)} ${String(r.spd).padStart(5)} ${String(r.tgt).padStart(4)} ${String(r.tdist).padStart(6)} ${String(r.steer).padStart(6)} ${String(r.thr).padStart(5)} ${String(r.strain).padStart(6)} ${String(r.sea).padStart(6)} ${r.air} ${r.pen}`)
}