// probe-bb-l28-iso.mjs — isolated L28 trace probe for #8667.
// Replays plan(0).script open-loop through the real step() and dumps a
// per-tick trace of the FIRST L28 attempt inside the levelT window
// [FROM, FROM+TICKS) (default: the last 90 ticks before the zenchan death
// at ~402), plus every input transition and event outside it. Tracks the
// pilot, every enemy (state, span, dir, angry/hot/snail), the bubbles and
// the door — and at the death event, the exact distance from the pilot to
// every enemy (the census reports zenchan@402 x6 byte-identical: the iso
// probe exists to read WHO and WHERE at the contact tick).
// Usage: node scripts/probe-bb-l28-iso.mjs [from] [ticks]
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { plan } from '../src/games/BubbleBobble/planner.js'

const FROM = Number(process.argv[2] ?? 320)
const TICKS = Number(process.argv[3] ?? 90)

const r = plan(0)
const gs = makeGame(0)
let tracing = false
let lastIn = ''
for (const inp of r.script) {
    step(gs, inp)
    const now = `l=${inp.left ? 1 : 0} r=${inp.right ? 1 : 0} u=${inp.up ? 1 : 0} d=${inp.down ? 1 : 0} f=${inp.fire ? 1 : 0}`
    if (!tracing && gs.level === 27) {
        tracing = true
        console.log(`L28 attempt begins (gs.tick=${gs.tick}, levelT=${gs.levelT})`)
    }
    for (const ev of gs.events) {
        if (!tracing) continue
        if (ev.type === 'trap') console.log(`t=${gs.levelT} TRAP ${ev.kind}@(${Math.round(ev.x)},${Math.round(ev.y)})`)
        else if (ev.type === 'pop') console.log(`t=${gs.levelT} POP ${ev.kind} chain=${ev.chain}@(${Math.round(ev.x)},${Math.round(ev.y)})`)
        else if (ev.type === 'popFree') console.log(`t=${gs.levelT} POPFREE@(${Math.round(ev.x)},${Math.round(ev.y)})`)
        else if (ev.type === 'escape') console.log(`t=${gs.levelT} ESCAPE id=${ev.id}@(${Math.round(ev.x)},${Math.round(ev.y)})`)
        else if (ev.type === 'flameKill') console.log(`t=${gs.levelT} FLAMEKILL ${ev.kind ?? ''}@(${Math.round(ev.x)},${Math.round(ev.y)})`)
        else if (ev.type === 'blubba') console.log(`t=${gs.levelT} BLUBBA ARRIVES (lingerT=${gs.lingerT})`)
        else if (ev.type === 'death' || ev.type === 'levelClear') {
            const p = gs.players[0]
            console.log(`t=${gs.levelT} ${ev.type}${ev.how ? ':' + ev.how : ''} — pilot@(${Math.round(p.x)},${Math.round(p.y)}) vx=${p.vx.toFixed(2)} vy=${p.vy.toFixed(2)} ${p.onGround ? 'ground' : 'air'}`)
            for (const e of gs.enemies) {
                const dx = Math.abs(e.x - p.x), dy = Math.abs(e.y - p.y)
                console.log(`    enemy ${e.kind}#${e.id}@(${Math.round(e.x)},${Math.round(e.y)}) ${e.state} dx=${dx.toFixed(1)} dy=${dy.toFixed(1)} dir=${e.dir ?? '-'} span=${e.span ? e.span.c0 + '-' + e.span.c1 + 'r' + e.span.row : '-'}${e.angry ? ' ANGRY' : ''}${e.hot ? ' HOT' : ''}${e.snail ? ' SNAIL' : ''}`)
            }
            console.log(`    bubbles: ${gs.bubbles.map((b) => `(${Math.round(b.x)},${Math.round(b.y)})${b.trapped ? 'T' : ''}${b.kind === 'flame' ? 'F' : ''}`).join(' ')}`)
            console.log(`L28 attempt ends — ${ev.type}${ev.how ? ':' + ev.how : ''}`)
            gs.events.length = 0
            process.exit(0)
        }
    }
    if (tracing && gs.levelT >= FROM && gs.levelT < FROM + TICKS) {
        if (now !== lastIn) console.log(`t=${gs.levelT} INPUT ${now}`)
        const p = gs.players[0]
        const en = gs.enemies.map((e) => `${e.kind}#${e.id}@(${Math.round(e.x)},${Math.round(e.y)})${e.state === 'walk' ? '' : ':' + e.state}${e.angry ? 'A' : ''}${e.hot ? 'H' : ''}${e.snail ? 'S' : ''}`).join(' ')
        const bub = gs.bubbles.map((b) => `(${Math.round(b.x)},${Math.round(b.y)})${b.trapped ? 'T' + (300 - (b.trapT ?? 0)) : ''}${b.kind === 'flame' ? 'F' : ''}`).join(' ')
        console.log(`t=${gs.levelT} p=(${Math.round(p.x)},${Math.round(p.y)})${p.onGround ? 'g' : 'a'} vx=${p.vx.toFixed(1)} vy=${p.vy.toFixed(1)} pow=${p.power ?? '-'} linger=${gs.lingerT} prog=${gs.progressT} bub=${bub} en=${en} door=${gs.door.open ? 1 : 0} in=${now}`)
    } else if (tracing && now !== lastIn) {
        console.log(`t=${gs.levelT} INPUT ${now}`)
    }
    lastIn = now
    gs.events.length = 0
}
console.log('script exhausted without L28 end')
