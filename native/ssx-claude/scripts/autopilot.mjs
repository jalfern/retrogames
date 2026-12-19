// argv: mode seed rider ticks [cold|hot] [fuzzSeed]. The web sim + planner,
// the same loop as `ssx-trace autopilot`: one "tick hash" line per tick, then
// the end. Diffing the two streams checks the port (sim AND planner, the hot
// line's fuel included) through whole tournaments on all six mountains —
// further than the goldens reach.
import { makeGame, step, stateHash } from '../../../src/games/SSX/sim.js'
import { makeDriver } from './drive.mjs'
const [mode = 'race', seed = '0', rider = '0', ticks = '20000', line = 'cold', fuzz = '0'] = process.argv.slice(2)
const g = makeGame(mode, Number(seed), Number(rider))
const next = makeDriver(g, { hot: line === 'hot', fuzz: Number(fuzz) })
let out = ''
for (let i = 0; i < Number(ticks) && !g.end; i++) {
    step(g, next()); g.events.length = 0
    out += `${g.tick} ${stateHash(g)}\n`
}
out += `end ${g.end} ${g.why}\n`
process.stdout.write(out)
