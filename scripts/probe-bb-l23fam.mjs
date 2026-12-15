// probe-bb-l23fam.mjs — #7607 stage 6: the monsta-wall death family from the
// REAL full-run census (plan(0)), not an isolated replay. Level index argv[2]
// (default 22 = L23). Per attempt: every trap/pop/escape/death event with its
// tick, the pilot's row at the event, and a 10-tick summary of pilot x/row +
// monsta hot state until the attempt ends. The full log goes to
// /tmp/forge/bb-l23fam.log; stdout the shape.
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { plan } from '../src/games/BubbleBobble/planner.js'
import { writeFileSync } from 'node:fs'

const LVL = Number(process.argv[2] ?? 22)
const r = plan(0)
const gs = makeGame(0)
const lines = []
let attempt = 0
let inL23 = false
let sumTick = 0
const L23 = LVL
for (const inp of r.script) {
    step(gs, inp)
    const p = gs.players[0]
    const row = Math.round((p.y + 8 - 16) / 16)
    for (const ev of gs.events) {
        if ((ev.type === 'level' || ev.type === 'screenReset') && gs.level === L23) {
            if (ev.type === 'screenReset' || !inL23) {
                attempt++; inL23 = true; sumTick = gs.levelT
                lines.push(`=== L23 ATTEMPT ${attempt} (gs.tick=${gs.tick}) ===`)
            }
        }
        if (inL23 && ev.type === 'death') { lines.push(`  *** DEATH t=${gs.levelT} how=${ev.how} sil=${gs.levelT - gs.progressT} pops/traps seen above`); inL23 = false }
        if (inL23 && ev.type === 'levelClear') { lines.push(`  *** CLEAR t=${gs.levelT}`); inL23 = false }
        if (inL23 && ev.type === 'trap') lines.push(`  *** TRAP t=${gs.levelT} kind=${ev.kind} p=r${row}`)
        if (inL23 && ev.type === 'pop') lines.push(`  *** POP t=${gs.levelT} p=r${row}`)
        if (inL23 && ev.type === 'escape') lines.push(`  *** ESCAPE t=${gs.levelT} kind=${ev.kind ?? '?'} p=r${row}`)
    }
    if (inL23 && gs.levelT - sumTick >= 10) {
        sumTick = gs.levelT
        const mons = gs.enemies.filter((e) => e.kind === 'monsta').map((e) => `m@${e.x.toFixed(0)}${e.hot ? 'H' : 'c'}`).join(' ')
        const floats = gs.enemies.filter((e) => e.state === 'float' || e.kind === 'pulppul').map((e) => `f@${e.x.toFixed(0)},${e.y.toFixed(0)}${e.angry ? '!' : ''}`).join(' ')
        const bub = gs.bubbles.find((b) => b.trapped)
        lines.push(`t=${gs.levelT} in=${[inp.left && 'L', inp.right && 'R', inp.up && 'U', inp.down && 'D', inp.fire && 'F'].filter(Boolean).join('') || '-'} p=(${p.x.toFixed(0)},r${row}${p.onGround ? 'g' : 'a'}) ${bub ? `bub@(${bub.x.toFixed(0)},${bub.y.toFixed(0)})` : 'bub=-'} ${mons} ${floats}`)
    }
    gs.events.length = 0
}
writeFileSync('/tmp/forge/bb-l23fam.log', lines.join('\n'))
const heads = lines.filter((l) => l.startsWith('===') || l.includes('***'))
console.log(heads.join('\n'))
