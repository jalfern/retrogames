// probe-bbcensus.mjs — the census instrument for #7607 (stage 3, committed
// with the stage-4 fix).
// Replays plan(0) through the real step() and reports, per attempt: level,
// outcome, death cause, levelT at end, and the max silence (levelT - progressT)
// on all-walker rosters with Blubba dead — the pin's own measure, per attempt.
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { plan } from '../src/games/BubbleBobble/planner.js'

const t0 = Date.now()
const r = plan(0)
console.log(`plan(0): ticks=${r.ticks} cleared=${r.levelsCleared} deaths=${r.deaths} score=${r.gs.score} end=${r.gs.end} level=${r.gs.level} planSeconds=${((Date.now() - t0) / 1000).toFixed(1)}`)

const gs = makeGame(0)
const attempts = []
let attempt = null
for (const inp of r.script) {
    step(gs, inp)
    for (const ev of gs.events) {
        if (ev.type === 'level' || ev.type === 'screenReset') {
            if (attempt) attempts.push(attempt)
            attempt = {
                level: gs.level + 1, name: gs.lv.name,
                roster: gs.enemies.map((e) => e.kind).join(','),
                startTick: gs.tick, maxSilence: 0, blubbaLive: false,
                end: null, how: null, endT: null, pops: 0, traps: 0,
            }
        } else if (ev.type === 'blubba') { if (attempt) attempt.blubbaLive = true }
        else if (ev.type === 'death') {
            if (attempt) { attempt.end = 'death'; attempt.how = ev.how; attempt.endT = gs.levelT }
            attempts.push(attempt); attempt = null
        } else if (ev.type === 'levelClear') {
            if (attempt) { attempt.end = 'clear'; attempt.endT = gs.levelT }
            attempts.push(attempt); attempt = null
        } else if (attempt && ev.type === 'pop') attempt.pops++
        else if (attempt && ev.type === 'trap') attempt.traps++
    }
    if (attempt) {
        const walkers = gs.enemies.length > 0 && gs.enemies.every((e) => e.state === 'walk')
        if (!attempt.blubbaLive && walkers) attempt.maxSilence = Math.max(attempt.maxSilence, gs.levelT - gs.progressT)
    }
    gs.events.length = 0
}
if (attempt) attempts.push(attempt)

const deaths = attempts.filter((a) => a.end === 'death')
const clears = attempts.filter((a) => a.end === 'clear')
console.log(`\nattempts=${attempts.length} clears=${clears.length} deaths=${deaths.length}`)
console.log(`deaths by how: ${JSON.stringify(deaths.reduce((m, a) => { m[a.how] = (m[a.how] || 0) + 1; return m }, {}))}`)
console.log(`death levels: ${deaths.map((a) => `L${a.level}(${a.how},${a.endT}t,sil${a.maxSilence})`).join(' ')}`)

// per-level attempt table
const byLevel = new Map()
for (const a of attempts) {
    if (!byLevel.has(a.level)) byLevel.set(a.level, [])
    byLevel.get(a.level).push(a)
}
console.log('\nper-level (level: tries, roster, outcomes, maxSilence):')
for (const [lv, list] of [...byLevel.entries()].sort((a, b) => a[0] - b[0])) {
    const outs = list.map((a) => (a.end === 'clear' ? `C${a.endT}` : `D${a.how}@${a.endT}`)).join(' ')
    const sil = Math.max(...list.map((a) => a.maxSilence))
    console.log(`  L${lv} [${list[0].roster}]: ${list.length}x { ${outs} } maxSil=${sil}`)
}

// worst silences
const worst = [...attempts].filter((a) => a.end !== 'clear').sort((a, b) => b.maxSilence - a.maxSilence).slice(0, 8)
console.log('\nworst non-clear attempts by silence:')
for (const a of worst) console.log(`  L${a.level} ${a.end} ${a.how || ''} sil=${a.maxSilence}t endT=${a.endT} roster=${a.roster} traps=${a.traps} pops=${a.pops}`)
