#!/usr/bin/env node
// lanes.mjs (bin) — feed the open-issues JSON array on stdin (the warden's
// $ISSUES verbatim), get eval-ready zsh vars out:
//
//   print -r -- "$ISSUES" | node scripts/lanes.mjs --free-a 1 --free-b 1 --b-loaded 1
//   A_TARGET=1253
//   B_TARGET=1254
//   C_TARGET=-          (M5 Studio slots c, d: --free-c / --free-d, #6156)
//   D_TARGET=-
//   E_TARGET=-          (the third M5 slot, on trial — #7255: --free-e)
//   KICK_A=1
//   KICK_B=1
//   QA_STUDIO_QUEUE=0
//   QA_MINI_QUEUE=0
//   QA_MINI_FLAGSHIP=0
//   LADDER=8
//
// Values are integers or `-` only (warden eval's this output; nothing else can
// cross). --help prints usage; a stdin that isn't JSON exits 1 loudly (the
// warden then keeps its own fallback ladder rather than idling).
//
// --studio-up 0|1 (#1290): the studio QA lane is idle, up, and will consume
// one queue item this tick — mini reserves it before falling through itself.
// --mini-up 0|1 (#2280): the same fact for the mini lane — mini2 reserves
// mini's share before falling through itself.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { BUILDER_LANES, LOCAL_MODEL_URL, M5_MODEL_URL, lanePattern, lanePlan } from './lib/lanes.mjs'
import { LANE_NAMES } from './lib/laneNames.mjs'
import { parseSettled } from './lib/settled.mjs'
import { parseSquadsDir } from './lib/squads.mjs'

const argv = process.argv.slice(2)
const flag = (name, dflt) => {
    const i = argv.indexOf(`--${name}`)
    return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt
}
if (argv.includes('--help')) {
    console.log('usage: <issues.json> lanes.mjs --free-a 0|1 --free-b 0|1 --b-loaded 0|1 --free-c 0|1 --free-d 0|1 --free-e 0|1 --studio-up 0|1 --mini-up 0|1 [--settled <path>] [--squads <dir>]')
    console.log('       lanes.mjs --lane-table   (no stdin: eval-ready zsh lane table, #5094 step 2)')
    process.exit(0)
}

// #5094 step 2: the lane table rendered for the shell. Same discipline as the
// plan output — the warden `eval`s it, so only single-quoted literals (no
// quotes inside) and bare integers may cross. Fail-open belongs to the CALLER
// (warden.sh keeps the pre-step-2 literals when this comes back empty).
if (argv.includes('--lane-table')) {
    const q = (s) => `'${String(s).replace(/['"`]/g, '')}'`
    console.log(`LANE_IDS=${q(BUILDER_LANES.map((l) => l.id).join(' '))}`)
    for (const l of BUILDER_LANES) {
        const u = l.id.toUpperCase()
        console.log(`LANE_${u}_NAME=${q(LANE_NAMES[l.id] || l.id)}`)
        console.log(`LANE_${u}_JOB=${q(l.job)}`)
        console.log(`LANE_${u}_DEV=${l.dev}`)
        console.log(`LANE_${u}_LOG=${q(l.log)}`)
        console.log(`LANE_${u}_STREAM=${q(l.stream)}`)
        console.log(`LANE_${u}_MODEL=${q(l.model)}`)
        console.log(`LANE_${u}_LOADED=${q(l.loaded)}`)
        console.log(`LANE_${u}_WITNESS=${q(l.witness)}`)
        console.log(`LANE_${u}_PAT=${q(lanePattern(l.id))}`)
        l.qaSpill && console.log(`LANE_${u}_QASPILL=1`)
    }
    // #5094: visible names for the QA node ids too — one mapping (LANE_NAMES),
    // one emitter; `scripts/forge` reads these for the sessions() labels.
    for (const [node, name] of Object.entries(LANE_NAMES)) {
        if (BUILDER_LANES.some((l) => l.id === node)) continue
        console.log(`LANE_${node.toUpperCase()}_NAME=${q(name)}`)
    }
    console.log(`LOCAL_MODEL_URL=${q(LOCAL_MODEL_URL)}`)
    console.log(`M5_MODEL_URL=${q(M5_MODEL_URL)}`)
    process.exit(0)
}

let raw = ''
await new Promise((res, rej) => {
    process.stdin.on('data', (c) => { raw += c })
    process.stdin.on('end', res)
    process.stdin.on('error', rej)
})
let issues
try {
    issues = JSON.parse(raw)
    if (!Array.isArray(issues)) throw new Error('not an array')
} catch (e) {
    console.error(`lanes.mjs: stdin is not an issues JSON array (${e.message})`)
    process.exit(1)
}

// #7248: Jon's settled/paused list — committed next to this bin, so the
// warden's origin/main checkout carries it. --settled overrides the path
// (settledcheck's fixtures point it at a temp file). Fail-open to [] on a
// missing or malformed file: the plan then honors nothing (pre-#7248
// behavior, the warden's own fail-open shape); settledcheck is the LOUD half
// that fails CI on malformed entries instead.
const settledPath = flag('settled', join(dirname(fileURLToPath(import.meta.url)), 'settled.json'))
let settled = []
try { settled = parseSettled(readFileSync(settledPath, 'utf8')) } catch { settled = [] }

// #7557: the squads dir — `forge focus <game>` writes scripts/squads/<slug>.json
// there (committed via PR to activate on the factory, the settled.json shape).
// --squads overrides the path (squadcheck's fixtures point it at a temp dir).
// Missing dir = no squads = today's planner exactly. A malformed FILE warns on
// stderr and honors nothing here — squadcheck is the LOUD half that fails CI
// instead (same split as settled).
const squadsDir = flag('squads', join(dirname(fileURLToPath(import.meta.url)), 'squads'))
let squads = []
try { squads = parseSquadsDir(squadsDir) } catch (e) { console.error(`lanes.mjs: ${e.message} — squad fence inactive`); squads = [] }

const plan = lanePlan({
    issues,
    settled,
    squads,
    freeA: flag('free-a', '0') === '1',
    freeB: flag('free-b', '0') === '1',
    bLoaded: flag('b-loaded', '1') === '1',
    freeC: flag('free-c', '0') === '1',
    freeD: flag('free-d', '0') === '1',
    freeE: flag('free-e', '0') === '1',
    studioUp: flag('studio-up', '1') === '1',
    miniUp: flag('mini-up', '1') === '1',
})
console.log(`A_TARGET=${plan.targets.a ?? '-'}`)
console.log(`B_TARGET=${plan.targets.b ?? '-'}`)
console.log(`C_TARGET=${plan.targets.c ?? '-'}`)
console.log(`D_TARGET=${plan.targets.d ?? '-'}`)
console.log(`E_TARGET=${plan.targets.e ?? '-'}`)
console.log(`KICK_A=${plan.kick.a ? 1 : 0}`)
console.log(`KICK_B=${plan.kick.b ? 1 : 0}`)
console.log(`QA_STUDIO_QUEUE=${plan.qaStudioQueue ? 1 : 0}`)
console.log(`QA_MINI_QUEUE=${plan.qaMiniQueue ? 1 : 0}`)
console.log(`QA_MINI_FLAGSHIP=${plan.qaMiniFlagship ? 1 : 0}`)
console.log(`QA_MINI2_QUEUE=${plan.qaMini2Queue ? 1 : 0}`)
console.log(`QA_MINI2_FLAGSHIP=${plan.qaMini2Flagship ? 1 : 0}`)
console.log(`LADDER=${plan.counts.ladder}`)
// #7557 item 6: squad lanes that fell back to the default queue (their squad
// shelf was empty). Quoted literal — the warden eval's this output; empty when
// no squad is dry. The pulse names them ("squad-dry:<lanes>").
console.log(`SQUAD_FALLBACK='${plan.squadFallback.join(',')}'`)
