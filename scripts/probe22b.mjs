// probe22b — characterize the storm#2026 loss under the rung-21 cure: is it a
// blowout (a real problem) or a close seed-sensitivity? Reports the hero's rank,
// finish time, the margin to the winner, and the hero's gate misses.
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

for (const seed of [2026, 424242]) {
    const gs = makeGame(seed, 'storm')
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) { step(gs, autoPad(gs)); tick++ }
    const order = gs.crafts.slice().sort((a, b) => (a.finishT - b.finishT) || (a.id - b.id))
    const hero = gs.crafts[0]
    const win = order[0]
    console.log(`storm#${seed}: hero rank ${order.indexOf(hero) + 1}/3  hero finishT ${hero.finished ? hero.finishT.toFixed(2) : 'DNF'}  winner finishT ${win.finished ? win.finishT.toFixed(2) : 'DNF'}  margin ${(hero.finished && win.finished ? hero.finishT - win.finishT : NaN).toFixed(2)}s`)
    for (const c of order) console.log(`   id ${c.id} ${c.finished ? c.finishT.toFixed(2) + 's' : 'DNF'}  misses ${c.misses ?? '?'}`)
}