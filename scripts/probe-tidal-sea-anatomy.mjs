// probe-tidal-sea-anatomy.mjs — the SEA anatomy sampler (chain #6168, rung 26).
//
// WHY THIS EXISTS. Rung 25 saturated the KICKER: gate, coefficient, kick, plain
// deficit and cap depth are all measured and rejected — the README's rung-25
// section is the saturation record. Rung 25's honest gaps point at the SEA:
// the census is BIMODAL (med airT 0.02 s — real airs plus 1–2-tick hops that
// carry vy > 0 but land immediately), and STATE's handoff names the three sea
// readings: exit speeds, kicker band geometry, hop share. This probe is them.
//
// WHAT IT MEASURES (observational — the measuring stick, never the patch):
//
//   - HOP SHARE: launches bucketed by airT — chatter (<0.1 s), short (0.1–0.3),
//     real (>=0.3, the rung-21 threshold). The bimodality, quantified.
//   - CHAIN ANATOMY: a chain = consecutive launches whose next launch lands
//     within CHAIN_GAP s of the previous touchdown (re-launch chatter on one
//     falling face). Per chain: length, chatter vs send composition, speed at
//     chain start vs end, the compounded exit tax the chain paid, and the
//     deepest surfVy the face offered (band geometry) vs the vy the chain
//     realized — does one kicker crossing convert into ONE send, or into N
//     hops that leak the face?
//   - EXIT TAX: per landing, the exitMultiplier the hull actually paid
//     (imported law, autoPad inputs) — chatter landings vs send landings, and
//     the compounded tax per race per craft. A 1-tick hop is not a "landing"
//     in the WR64 sense (land parallel, gas on, drive out) — if chatter pays
//     the send tax, the storm field is being taxed for riding its own sea.
//   - BAND GEOMETRY: surfVy at trigger, per launch bucket — where on the face
//     each class of launch fires.
//   - HOP TICKS: the airT histogram in DT units (storm) — the dense chatter
//     band that picked the exemption candidates.
//
// RUNG 26 (close 2026-12-12): this probe is the rung-25 handoff realized — the
// three sea readings plus the tick histogram. The cure it led to (EXIT_HOP:
// chatter landings pay NO exit tax) was SWEPT AND REJECTED at every depth
// (0.04/0.06/0.1/0.21 = <=2/3/5/12 ticks exempt): each loses the storm
// win-pin on seed 42 (A 5/6, B 11/12) and thins the real-air margin under the
// alarm — the rivals chatter more than the hero, so the chatter tax is
// LOAD-BEARING balance, not waste. The probe stays: the hop share and tax
// readouts are the regression record any future sea rung re-measures against.
// See the rung-26 README section for the sweep table.
//
// PROTOCOLS: A (pin protocol seeds) and B (anatomy protocol seeds), both bays.
//
// Usage: node scripts/probe-tidal-sea-anatomy.mjs [--json <path>]
import { makeGame, step, autoPad, exitMultiplier, FLIP_BAND } from '../src/games/TidalRush/sim.js'
import { surfaceVy, mixVy, frontW } from '../src/games/TidalRush/water.js'

const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const DT = 1 / 60
const REAL_T = 0.3      // rung-21 real-air threshold
const CHATTER_T = 0.1   // a hop: lands inside ~6 ticks
const CHAIN_GAP = 0.25  // re-launch within this window of touchdown = same chain
const RACE_TICKS = 240 * 60

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const n = gs.crafts.length
    // per craft: launch records + chain grouping
    const launches = gs.crafts.map(() => [])
    const live = gs.crafts.map(() => null)
    const wasAir = gs.crafts.map(() => false)
    const lastLandTick = gs.crafts.map(() => -1e9)
    const chainOf = gs.crafts.map(() => -1)
    const chains = gs.crafts.map(() => [])
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        const pad = autoPad(gs)
        step(gs, pad)
        tick++
        gs.crafts.forEach((c, i) => {
            // the same surface the sim samples (front-mixed) — band geometry read
            const fr = gs.front
            const old = gs.seaCur, next = gs.seaTarget
            const sVy = fr ? mixVy(c.x, c.z, gs.t, old, next, frontW(c.x, c.z, fr)) : surfaceVy(c.x, c.z, gs.t, old)
            if (!wasAir[i] && c.airborne) {
                // launch: group into a chain when the previous touchdown was recent
                let ch = chainOf[i]
                const since = (tick - 1) * DT - lastLandTick[i]
                if (ch < 0 || since > CHAIN_GAP) { ch = chains[i].length; chains[i].push({ launches: [] }) }
                chainOf[i] = ch
                const rec = { tick, airT: 0, vy: c.vy, speed: c.speed, surfVy: sVy, chain: ch, tax: 1 }
                launches[i].push(rec)
                live[i] = rec
                chains[i][ch].launches.push(rec)
            } else if (wasAir[i] && !c.airborne) {
                // touchdown: the exit tax the hull just paid (law inputs at landing)
                if (live[i]) {
                    live[i].tax = exitMultiplier(pad.brake, c.throttle, c.lean, c.absorb)
                    live[i].landTick = tick
                    live[i].absorb = c.absorb
                }
                lastLandTick[i] = tick * DT
                live[i] = null
            }
            if (c.airborne && live[i]) live[i].airT += DT
            wasAir[i] = c.airborne
        })
    }
    const heroWin = gs.crafts[0].finished && gs.crafts.every((c) => c.id === 0 || !c.finished || c.finishT >= gs.crafts[0].finishT)
    return { launches: launches.flat(), chains: chains.flat(), heroWin, raceT: gs.t, nCraft: n }
}

const bucket = (airT) => (airT < CHATTER_T ? 'chatter' : airT < REAL_T ? 'short' : 'real')

const report = (tag, seeds) => {
    const out = {}
    console.log(`--- ${tag}: ${seeds.length} seeds × 2 bays ---`)
    for (const bay of BAYS) {
        const all = [], allChains = []
        let wins = 0
        for (const seed of seeds) {
            const r = run(seed, bay)
            all.push(...r.launches)
            allChains.push(...r.chains)
            if (r.heroWin) wins++
        }
        const races = seeds.length
        const perRaceCraft = all.length / (races * 3)
        const counts = { chatter: 0, short: 0, real: 0 }
        for (const l of all) counts[bucket(l.airT)]++
        console.log(`  ${bay}: launches/race/craft ${perRaceCraft.toFixed(1)}  hero ${wins}/${races}`)
        console.log(`    buckets: chatter(<${CHATTER_T}s) ${(counts.chatter / all.length * 100).toFixed(1)}%  short ${(counts.short / all.length * 100).toFixed(1)}%  real(>=${REAL_T}s) ${(counts.real / all.length * 100).toFixed(1)}%`)
        // hop ticks: the airT histogram in DT units — the dense chatter band is
        // where an exemption family would aim; rung 26 measured it to pick the
        // threshold candidates (1-3 ticks dense, 4-12 sparse, >=13 continuous).
        if (bay === 'storm') {
            const hist = {}
            let tail = 0
            for (const l of all) {
                const t = Math.round(l.airT / DT)
                if (t <= 15) hist[t] = (hist[t] || 0) + 1; else tail++
            }
            console.log(`    hop ticks: ${Object.keys(hist).sort((a, b) => a - b).map((t) => `${t}:${(hist[t] / all.length * 100).toFixed(1)}%`).join(' ')} >15:${(tail / all.length * 100).toFixed(1)}%`)
        }

        // chains: composition, tax, band geometry
        const lenHist = {}
        let taxChatter = 0, nTaxChatter = 0, taxSend = 0, nTaxSend = 0
        let chainSpeedIn = 0, chainSpeedOut = 0, nChainSpeed = 0
        let sendsPerChain = 0, chatterPerChain = 0
        let faceDepthMax = 0, realizedVyMax = 0
        const chainReal = { withSend: 0, chatterOnly: 0 }
        for (const ch of allChains) {
            const L = ch.launches
            lenHist[L.length] = (lenHist[L.length] || 0) + 1
            const hasReal = L.some((l) => l.airT >= REAL_T)
            if (hasReal) chainReal.withSend++; else chainReal.chatterOnly++
            sendsPerChain += L.filter((l) => l.airT >= REAL_T).length
            chatterPerChain += L.filter((l) => l.airT < REAL_T).length
            for (const l of L) {
                if (l.airT < REAL_T) { taxChatter += l.tax; nTaxChatter++ } else { taxSend += l.tax; nTaxSend++ }
                if (-l.surfVy > faceDepthMax) faceDepthMax = -l.surfVy
                if (l.vy > realizedVyMax) realizedVyMax = l.vy
            }
            if (L.length >= 2) {
                chainSpeedIn += L[0].speed
                chainSpeedOut += L[L.length - 1].speed * (L[L.length - 1].tax || 1)
                nChainSpeed++
            }
        }
        const compTax = (L) => L.reduce((a, l) => a * (l.tax || 1), 1)
        const chainTaxMean = allChains.length ? allChains.reduce((a, ch) => a + compTax(ch.launches), 0) / allChains.length : 1
        console.log(`    chains: ${allChains.length} (${(allChains.length / races / 3).toFixed(1)}/race/craft)  len hist ${Object.entries(lenHist).slice(0, 8).map(([k, v]) => `${k}:${v}`).join(' ')}${Object.keys(lenHist).length > 8 ? ' …' : ''}`)
        console.log(`    chain composition: sends/chain ${(sendsPerChain / allChains.length).toFixed(2)}  chatter/chain ${(chatterPerChain / allChains.length).toFixed(2)}  chains w/ send ${chainReal.withSend}  chatter-only ${chainReal.chatterOnly}`)
        console.log(`    exit tax: chatter mean ${nTaxChatter ? (taxChatter / nTaxChatter).toFixed(4) : '—'}  send mean ${nTaxSend ? (taxSend / nTaxSend).toFixed(4) : '—'}  chain compounded mean ${chainTaxMean.toFixed(4)}`)
        if (nChainSpeed) console.log(`    chain speed: in ${chainSpeedIn.toFixed(1)} -> out ${chainSpeedOut.toFixed(1)} over ${nChainSpeed} multi-hop chains (mean ${(chainSpeedOut / chainSpeedIn).toFixed(4)} — exit tax + drag/thrust inside the chain)`)
        console.log(`    band: face depth max ${faceDepthMax.toFixed(2)} m/s  realized vy max ${realizedVyMax.toFixed(2)} m/s`)
        out[bay] = { perRaceCraft, wins, counts, chains: allChains.length, chainReal, taxChatter: nTaxChatter ? taxChatter / nTaxChatter : 0, taxSend: nTaxSend ? taxSend / nTaxSend : 0, chainTaxMean }
        console.log('')
    }
    return out
}

const jsonIdx = process.argv.indexOf('--json')
const jsonPath = jsonIdx >= 0 ? process.argv[jsonIdx + 1] : null

console.log(`probe-tidal-sea-anatomy — hop share, chain anatomy, band geometry (chatter <${CHATTER_T}s, real >=${REAL_T}s, chain gap ${CHAIN_GAP}s)\n`)
const reportA = report('A: pin protocol', PIN_SEEDS)
const reportB = report('B: anatomy protocol', ANAT_SEEDS)

const stormA = reportA.storm
console.log(`SEA READ (storm, A): chatter share ${(stormA.counts.chatter / (stormA.counts.chatter + stormA.counts.short + stormA.counts.real) * 100).toFixed(1)}%  chains/race/craft ${(stormA.chains / 6 / 3).toFixed(1)}  chatter-only chains ${stormA.chainReal.chatterOnly}/${stormA.chainReal.withSend + stormA.chainReal.chatterOnly}  chatter tax ${stormA.taxChatter.toFixed(4)}`)

if (jsonPath) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(jsonPath, JSON.stringify({ A: reportA, B: reportB }, null, 2))
    console.log(`\njson: ${jsonPath}`)
}