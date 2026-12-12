// probe14j.mjs — why the handstand-crawl pin moved: run the g6 scenario
// (30 s autoPad cruise, 15 s gas+brake, 6 s brake anchor) on the OLD sim
// (/tmp/probe14e/sim_ctl.js = pre-rung-14) and the NEW one, printing the
// three velocities + every bump contact involving the head.
const OLD = await import('/tmp/probe14e/sim_ctl.js')
const NEW = await import(new URL('../src/games/TidalRush/sim.js', import.meta.url).pathname)

function run(mod, label) {
    const g = mod.makeGame(7)
    const c = g.crafts[0]
    for (let t = 0; t < 60 * 30; t++) mod.step(g, { ...mod.autoPad(g), throttle: 1, b: false })
    const vCruise = c.speed
    const trace = []
    for (let t = 0; t < 60 * 15; t++) {
        mod.step(g, { ...mod.autoPad(g), throttle: 1, brake: true, b: false })
        if (t % 60 === 59) {
            let nr = null, nd = 99
            for (const r of g.crafts.slice(1)) { const d = Math.hypot(r.x - c.x, r.z - c.z); if (d < nd) { nd = d; nr = r } }
            trace.push(`${c.speed.toFixed(1)}|${nr.name} ${nr.speed.toFixed(1)} d${nd.toFixed(1)}`)
        }
    }
    const vCrawl = c.speed
    for (let t = 0; t < 60 * 6; t++) mod.step(g, { ...mod.autoPad(g), throttle: 0, brake: true })
    const vAnchor = c.speed
    console.log(`${label}: cruise ${vCruise.toFixed(2)}  crawl ${vCrawl.toFixed(2)}  anchor ${vAnchor.toFixed(2)}`)
    console.log(`   head v | nearest rival v, dist per second:`)
    console.log(`   ${trace.join('  ')}`)
}
run(OLD, 'old')
run(NEW, 'new')

// head-only: the verb without the pack — if old ≡ new here, the law provably
// does not move the handstand-crawl verb (the pack contact is rung 7's law).
function runSolo(mod, label) {
    const g = mod.makeGame(7)
    g.crafts.splice(1)
    const c = g.crafts[0]
    for (let t = 0; t < 60 * 30; t++) mod.step(g, { ...mod.autoPad(g), throttle: 1, b: false })
    const vCruise = c.speed
    for (let t = 0; t < 60 * 15; t++) mod.step(g, { ...mod.autoPad(g), throttle: 1, brake: true, b: false })
    const vCrawl = c.speed
    for (let t = 0; t < 60 * 6; t++) mod.step(g, { ...mod.autoPad(g), throttle: 0, brake: true })
    const vAnchor = c.speed
    console.log(`${label} solo: cruise ${vCruise.toFixed(4)}  crawl ${vCrawl.toFixed(4)}  anchor ${vAnchor.toFixed(4)}  band ${vCruise > 12 && vCrawl > 2 && vCrawl < 6 ? 'IN' : 'OUT'}`)
}
runSolo(OLD, 'old')
runSolo(NEW, 'new')
