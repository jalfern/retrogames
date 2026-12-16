// probe-bb-l22-iso.mjs — trace ALL isolated L22 attempts (#7607 stage 8).
// The census's new end: L22 [zenchan×5, tongling×2] holds silent (maxSil
// 2551t) after the opening 2 traps + 2 pops, then a tongling collects.
// Same shape as probe-bb-l23-iso.mjs: mortal planner, fresh entry, full
// per-tick log to /tmp/forge/bb-l22-iso.log; stdout gets every event and
// the tail around each death.
import { makeGame, step, startLevel } from '../src/games/BubbleBobble/sim.js'
import { decide } from '../src/games/BubbleBobble/planner.js'
import { writeFileSync } from 'node:fs'

const gs = makeGame(0)
startLevel(gs, 21)
const lines = []
const events = []
const kindCh = { zenchan: 'z', tongling: 't', pulppul: 'p', monsta: 'm', boss: 'B' }
let attempt = 1
let deathTails = []
let lastDeaths = []
for (let t = 0; t < 30000; t++) {
    const inp = decide(gs, 0)
    const inStr = [inp.left && 'L', inp.right && 'R', inp.up && 'U', inp.down && 'D', inp.fire && 'F'].filter(Boolean).join('') || '-'
    step(gs, inp)
    const p = gs.players[0]
    const sil = gs.levelT - gs.progressT
    const es = gs.enemies.map((e) => {
        const st = e.state === 'walk' ? (e.dir > 0 ? '>' : '<') : e.state === 'trap' ? 'T' : e.state === 'float' ? 'f' : e.state[0]
        return `${kindCh[e.kind] || e.kind[0]}${e.x.toFixed(0)}${st}${e.snail ? 's' : ''}${e.angry ? '!' : ''}${e.hot ? 'H' : ''}`
    }).join(' ')
    lines.push(`t=${gs.levelT} sil=${sil} in=${inStr} p=(${p.x.toFixed(1)},${p.y.toFixed(1)}${p.onGround ? 'g' : `v${(p.vy || 0).toFixed(1)}`}) bub=${gs.bubbles.length} E=[${es}]`)
    for (const ev of gs.events) {
        events.push(`A${attempt} t=${gs.levelT} ${JSON.stringify(ev)}`)
        if (ev.type === 'death') { lastDeaths.push(lines.slice(-25)); lines.push(`*** DEATH A${attempt} how=${ev.how} t=${gs.levelT} sil=${sil}`) }
        if (ev.type === 'screenReset') { attempt++; lines.push(`=== ATTEMPT ${attempt} (gs.tick=${gs.tick}) ===`) }
    }
    gs.events.length = 0
    if (gs.end === 'over') break
    if (gs.levelPhase !== 'play') break
}
writeFileSync('/tmp/forge/bb-l22-iso.log', lines.join('\n'))
console.log(`attempts=${attempt} end=${gs.end || '-'} levelPhase=${gs.levelPhase}`)
console.log('EVENTS:')
for (const e of events) if (!e.includes('"type":"score"') && !e.includes('"type":"fruit"')) console.log(' ', e)
for (let i = 0; i < lastDeaths.length; i++) {
    console.log(`\nTAIL before death ${i + 1} (-22):`)
    console.log(lastDeaths[i].join('\n'))
}
