// probe-bb-l24-iso.mjs — isolated L24 trace probe for #8253.
// Replays plan(0).script open-loop through the real step() and dumps a
// per-tick trace of the FIRST L24 attempt inside the levelT window
// [FROM, FROM+TICKS) (default 560..700), plus every input transition in
// the window. Stops at the attempt's end (death / levelClear).
// Usage: node scripts/probe-bb-l24-iso.mjs [from] [ticks]
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { plan } from '../src/games/BubbleBobble/planner.js'

const FROM = Number(process.argv[2] ?? 560)
const TICKS = Number(process.argv[3] ?? 140)

const r = plan(0)
const gs = makeGame(0)
let tracing = false
let lastIn = ''
for (const inp of r.script) {
    step(gs, inp)
    const now = `l=${inp.left ? 1 : 0} r=${inp.right ? 1 : 0} u=${inp.up ? 1 : 0} d=${inp.down ? 1 : 0} f=${inp.fire ? 1 : 0}`
    if (!tracing && gs.level === 23) {
        tracing = true
        console.log(`L24 attempt begins (gs.tick=${gs.tick}, levelT=${gs.levelT})`)
    }
    if (tracing && gs.levelT >= FROM && gs.levelT < FROM + TICKS) {
        if (now !== lastIn) console.log(`t=${gs.levelT} INPUT ${now}`)
        const p = gs.players[0]
        const monsta = gs.enemies.find((e) => e.kind === 'monsta')
        const bub = gs.bubbles.map((b) => `(${Math.round(b.x)},${Math.round(b.y)})${b.trapped ? 'T' : ''}${b.kind === 'flame' ? 'F' : ''}`).join(' ')
        const en = gs.enemies.map((e) => `${e.kind}@(${Math.round(e.x)},${Math.round(e.y)})${e.state === 'walk' ? '' : ':' + e.state}`).join(' ')
        const it = gs.items.map((i) => `${i.kind}@(${Math.round(i.x)},${Math.round(i.y)})`).join(' ')
        console.log(`t=${gs.levelT} p=(${Math.round(p.x)},${Math.round(p.y)})${p.onGround ? 'g' : 'a'} vx=${p.vx.toFixed(1)} dir=${p.dir} mon=${monsta ? `(${Math.round(monsta.x)},${Math.round(monsta.y)})${monsta.state}${monsta.hot ? 'H' : ''}` : '-'} bub=${bub} en=${en} it=[${it}] door=${gs.door.open ? 1 : 0} prog=${gs.progressT} in=${now}`)
    }
    lastIn = now
    let done = false
    for (const ev of gs.events) {
        if (tracing && (ev.type === 'death' || ev.type === 'levelClear')) {
            console.log(`t=${gs.levelT} ${ev.type}${ev.how ? ':' + ev.how : ''} — L24 attempt ends`)
            done = true
        }
    }
    gs.events.length = 0
    if (done) break
}