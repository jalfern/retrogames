// probe-bb-l3wall.mjs — the L3 wall under the stage-8 wobble law: replay
// plan(0), log every trap/escape/pop event of the FIRST L3 attempt with its
// levelT, then the last 900 ticks' shape (pilot, enemies, bubbles) before
// the blubba death at 6939.
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { plan } from '../src/games/BubbleBobble/planner.js'

const r = plan(0)
const gs = makeGame(0)
let inL3 = false
let deathLt = Infinity
const events = []
let snap = []
let ring = []
for (const inp of r.script) {
    step(gs, inp)
    for (const ev of gs.events) {
        if (!inL3 && ev.type === 'level') {
            if (gs.level + 1 === 3) inL3 = true
        }
        if (inL3 && ['trap', 'escape', 'pop', 'popFree', 'flameKill', 'doorOpen', 'death', 'blubba'].includes(ev.type)) {
            events.push(`${ev.type} ${ev.kind || ''} id=${ev.id ?? '-'} lt=${gs.levelT} x=${(ev.x ?? 0).toFixed(0)} y=${(ev.y ?? 0).toFixed(0)}`)
        }
        if (inL3 && ev.type === 'death') deathLt = gs.levelT
    }
    gs.events.length = 0
    if (inL3 && gs.levelT % 60 === 0) {
        const p = gs.players[0]
        ring.push(`lt=${gs.levelT} p=(${p.x.toFixed(0)},${p.y.toFixed(0)})${p.onGround ? 'G' : 'A'} cool=${p.cool} | ` +
            gs.enemies.map((e) => `${e.kind.slice(0, 4)}${e.state === 'trap' ? 'T' : e.state === 'walk' ? 'w' : e.state === 'float' ? 'f' : e.state}${e.angry ? '!' : ''}@${e.x.toFixed(0)},${e.y.toFixed(0)}`).join(' ') +
            ' | ' + gs.bubbles.map((b) => `b(${b.x.toFixed(0)},${b.y.toFixed(0)})${b.trapped ? 'T' : ''}`).join(' '))
        if (ring.length > 15) ring.shift()
    }
    if (inL3 && deathLt < Infinity && gs.levelT >= deathLt) break
}
snap = ring
console.log(`L3 attempt events (${events.length}, death at lt=${deathLt === Infinity ? 'none' : deathLt}):`)
for (const e of events) console.log('  ' + e)
console.log(`\nlast 900 ticks (60-tick samples, ${snap.length}):`)
for (const s of snap) console.log('  ' + s)