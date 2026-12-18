// probe-bb-l25-iso.mjs — isolated L25 trace probe for #8635.
// Replays plan(0).script open-loop through the real step() and dumps a
// per-tick trace of the FIRST L25 attempt inside the levelT window
// [FROM, FROM+TICKS) (default: the last 320 ticks before the blubba death
// at ~11317), plus every input transition in the window. Tracks the linger
// clock, Blubba's position/speed and the door state — the escape-cascade
// clock is the wall this probe exists to read. Stops at the attempt's end.
// Usage: node scripts/probe-bb-l25-iso.mjs [from] [ticks]
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { plan } from '../src/games/BubbleBobble/planner.js'

const FROM = Number(process.argv[2] ?? 11000)
const TICKS = Number(process.argv[3] ?? 320)

const r = plan(0)
const gs = makeGame(0)
let tracing = false
let lastIn = ''
let blubbaAt = -1
let lastTrap = -1
for (const inp of r.script) {
    step(gs, inp)
    const now = `l=${inp.left ? 1 : 0} r=${inp.right ? 1 : 0} u=${inp.up ? 1 : 0} d=${inp.down ? 1 : 0} f=${inp.fire ? 1 : 0}`
    if (!tracing && gs.level === 24) {
        tracing = true
        console.log(`L25 attempt begins (gs.tick=${gs.tick}, levelT=${gs.levelT}, blubbaAt=${gs.blubbaNext})`)
    }
    for (const ev of gs.events) {
        if (tracing && ev.type === 'blubba') { blubbaAt = gs.levelT; console.log(`t=${gs.levelT} BLUBBA ARRIVES (lingerT=${gs.lingerT})`) }
        if (tracing && ev.type === 'trap') { lastTrap = gs.levelT }
    }
    if (tracing && gs.levelT >= FROM && gs.levelT < FROM + TICKS) {
        if (now !== lastIn) console.log(`t=${gs.levelT} INPUT ${now}`)
        const p = gs.players[0]
        const bb = gs.blubbas.map((b) => `bb@(${Math.round(b.x)},${Math.round(b.y)})spd${b.spd?.toFixed(2)}`).join(' ')
        const bub = gs.bubbles.map((b) => `(${Math.round(b.x)},${Math.round(b.y)})${b.trapped ? 'T' + (300 - (b.trapT ?? 0)) : ''}${b.kind === 'flame' ? 'F' : ''}`).join(' ')
        const en = gs.enemies.map((e) => `${e.kind}@(${Math.round(e.x)},${Math.round(e.y)})${e.state === 'walk' ? '' : ':' + e.state}${e.hot ? 'H' : ''}`).join(' ')
        console.log(`t=${gs.levelT} p=(${Math.round(p.x)},${Math.round(p.y)})${p.onGround ? 'g' : 'a'} vx=${p.vx.toFixed(1)} linger=${gs.lingerT} ${bb} bub=${bub} en=${en} door=${gs.door.open ? 1 : 0} lastTrap=${lastTrap} in=${now}`)
    }
    lastIn = now
    let done = false
    for (const ev of gs.events) {
        if (tracing && (ev.type === 'death' || ev.type === 'levelClear')) {
            console.log(`t=${gs.levelT} ${ev.type}${ev.how ? ':' + ev.how : ''} — L25 attempt ends`)
            done = true
        }
    }
    gs.events.length = 0
    if (done) break
}