// probe-bb-hold6.mjs — #7607 stage 6: trace the L23 bubble-hold death.
// Replays L23 isolated; from the trap tick logs pilot input/pos, the trapped
// bubble's x/y, and every monsta's x/hot/span each tick. stdout capped.
import { makeGame, step, startLevel } from '../src/games/BubbleBobble/sim.js'
import { decide } from '../src/games/BubbleBobble/planner.js'

const gs = makeGame(0)
startLevel(gs, 22)
let trapping = -1
const out = []
for (let t = 0; t < 600; t++) {
    const inp = decide(gs, 0)
    step(gs, inp)
    const p = gs.players[0]
    const tb = gs.bubbles.find((b) => b.trapped)
    const te = tb ? gs.enemies.find((e) => e.id === tb.trapped) : null
    if (te && trapping < 0) trapping = gs.levelT
    if (trapping >= 0 && gs.levelT - trapping <= 260) {
        const inStr = [inp.left && 'L', inp.right && 'R', inp.up && 'U', inp.down && 'D', inp.fire && 'F'].filter(Boolean).join('') || '-'
        const mons = gs.enemies.filter((e) => e.kind === 'monsta').map((e) =>
            `m@${e.x.toFixed(0)}y${e.y.toFixed(0)}${e.hot ? 'H' : 'c'}span[${e.span ? `${e.span.c0}-${e.span.c1}r${e.span.row}` : '?'}]dir${e.dir > 0 ? '>' : '<'}`)
        const others = gs.enemies.filter((e) => e.kind !== 'monsta' && e.state !== 'trap').map((e) => `${e.kind[0]}@${e.x.toFixed(0)}y${e.y.toFixed(0)}`).join(' ')
        out.push(`t=${gs.levelT} in=${inStr} p=(${p.x.toFixed(1)},${p.y.toFixed(1)}${p.onGround ? 'g' : `v${(p.vy || 0).toFixed(1)}`}) bub=${tb ? `(${tb.x.toFixed(0)},${tb.y.toFixed(0)})r${tb.r}` : 'NONE'} | ${mons.join(' ')} | ${others}`)
    }
    if (gs.events.some((e) => e.type === 'death')) {
        out.push(`*** DEATH ${gs.events.find((e) => e.type === 'death').how} t=${gs.levelT}`)
        break
    }
    gs.events.length = 0
}
console.log(out.join('\n'))
