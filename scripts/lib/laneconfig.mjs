#!/usr/bin/env node
// laneconfig.mjs — the per-lane project config that keeps every request a lane
// makes on that lane's OWN model server (#8443, Jon 2026-12-17).
//
// The bug: OpenCode 2.2.4 resolves the MAIN model from the --model CLI flag,
// but its side calls (session naming, title generation, at least one other
// small call) use `small_model` — and no CLI flag sets it. Every machine's
// global ~/.config/opencode/opencode.json points small_model at the M3
// Studio's server (omlx, :8000), so every lane whose model runs elsewhere
// (M5 builders c/d/e, the minis, the 3090) depended on the M3 Studio being
// up for no reason, and loaded a second Qwen4 onto it nobody accounted for.
//
// The fix (measured by studio-infra, 2026-12-17): a project-level
// opencode.json in the session's working directory carrying model AND
// small_model set to the lane's own route moves every side call to that
// provider. Environment-variable config (OPENCODE_CONFIG,
// OPENCODE_CONFIG_CONTENT) did NOT take effect on 2.2.4 — the file is the
// only lever.
//
// So every lane start (forge.sh — builder slots a–e and the critic fires —
// and forge-qa.sh — the QA nodes) calls `write` right before `opencode run`:
//   - the tracked template (opencode.template.json — permissions + model
//     name) is the source; merge = install (origin/main first, the working
//     tree as fallback), the keysync pattern;
//   - model + small_model get stamped with the lane's route (the
//     provider/model from --model; an empty route = riding direct, so the
//     template's own model is the route — slots a/b with no tap answer);
//   - the generated file is UNTRACKED + gitignored: every session starts in
//     the main checkout ($REPO), whose tree must stay clean (a dirty tracked
//     file is a corpse to the next session's step 1);
//   - a route record (/tmp/forge/route-<id>.json) lands beside it, so the
//     warden's pulse can answer "is any lane's side calls landing on another
//     machine?" — `pulse` compares each fresh record's provider against the
//     lane's home machine. HOMES below is semantic, not syntactic: a tap's
//     baseURL is local, but c/d/e's taps forward upstream to the M5.
//
// FAIL-OPEN everywhere (the house law): no template, a bad route, a missing
// lib — `write` says nothing and exits 0; the session routes exactly as
// before the fix. A gate that can stop the factory is worse than no gate.
//
// usage:
//   laneconfig.mjs write --template <path> --out <path> [--route <provider/model>] [--id <lane>] [--records <dir>]
//   laneconfig.mjs pulse [--records <dir>] [--max-age-h <hours>]

import { readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// Which machine's inference a provider serves. laneconfigcheck pins this
// table; update it when a provider or a lane's home changes.
export const HOMES = {
    a: ['omlx', 'omlxtap'], // M3 Studio — slot a's tap :8010
    b: ['omlx', 'omlxtapb'], // M3 Studio — slot b's tap :8012
    studio: ['omlx', 'omlxtapstudio'], // M3 Studio QA — tap :8011
    builder: ['omlx'], // M3 Studio builder spill — no tap of its own
    c: ['omlxm5', 'omlxtapc'], // M5 Ultra Studio — tap :8016 forwards upstream
    d: ['omlxm5', 'omlxtapd'], // M5 Ultra Studio — tap :8017 forwards upstream
    e: ['omlxm5', 'omlxtape'], // M5 Ultra Studio — tap :8018 forwards upstream
    mini: ['omlxmini', 'omlxtapmini'], // M5 mini — direct :18000 / tap :8013
    mini2: ['omlxmini', 'omlxtapmini2'], // M5 mini second slot — tap :8014
    mbp: ['omlxmbp'], // the MBP — direct :18001
    gpu3090: ['gpu3090', 'gpu3090tap'], // the 3090 box — tunnel :18091 / tap :8015
}

const argv = process.argv.slice(2)
const cmd = argv[0]
const flags = {}
for (let i = 1; i < argv.length; i++) {
    if (argv[i].startsWith('--') && argv[i].length > 2) {
        const k = argv[i].slice(2)
        const v = argv[i + 1]
        if (v !== undefined && !v.startsWith('--')) { flags[k] = v; i++ } else flags[k] = 'true'
    }
}

const atomicWrite = (path, text) => {
    const tmp = `${path}.${process.pid}.tmp`
    writeFileSync(tmp, text)
    renameSync(tmp, path)
}

function cmdWrite() {
    const tplPath = flags.template
    const outPath = flags.out
    if (!tplPath || !outPath) {
        console.error('usage: laneconfig.mjs write --template <path> --out <path> [--route <provider/model>] [--id <lane>] [--records <dir>]')
        process.exit(2)
    }
    let tpl
    try { tpl = JSON.parse(readFileSync(tplPath, 'utf8')) }
    catch {
        console.log(`laneconfig: no readable template at ${tplPath} — fail-open (side calls ride the global small_model)`)
        process.exit(0)
    }
    // Empty route = the lane rides direct (no tap answered): the template's
    // own model IS this machine's server, so small_model follows it.
    let route = String(flags.route || '').trim() || String(tpl.model || '').trim()
    if (!/^[^\s/]+\/\S+/.test(route)) {
        console.log(`laneconfig: route "${route}" is not provider/model — fail-open (nothing written)`)
        process.exit(0)
    }
    const cfg = { ...tpl, model: route, small_model: route }
    try {
        atomicWrite(outPath, `${JSON.stringify(cfg, null, 2)}\n`)
    } catch (e) {
        console.log(`laneconfig: write to ${outPath} failed (${e.message}) — fail-open`)
        process.exit(0)
    }
    if (flags.id && flags.id !== 'true') {
        const dir = flags.records || '/tmp/forge'
        try {
            mkdirSync(dir, { recursive: true })
            atomicWrite(join(dir, `route-${flags.id}.json`),
                `${JSON.stringify({ id: flags.id, route, ts: new Date().toISOString() }, null, 2)}\n`)
        } catch { /* the record is evidence, not the fix — its absence only costs the pulse a field */ }
    }
    console.log(`laneconfig: ${flags.id || '?'} route=${route} -> ${outPath} (small_model follows; side calls stay on this lane's server)`)
}

function cmdPulse() {
    const dir = flags.records || '/tmp/forge'
    const maxAgeMs = (Number(flags['max-age-h']) || 24) * 3600e3
    let files
    try { files = readdirSync(dir) } catch { return } // no records dir: no field, fail-open
    const ok = []
    const drift = []
    for (const f of files) {
        const m = /^route-(.+)\.json$/.exec(f)
        if (!m) continue
        const id = m[1]
        const home = HOMES[id]
        if (!home) continue // an id this map does not know: stay quiet, never false-alarm
        let rec
        try { rec = JSON.parse(readFileSync(join(dir, f), 'utf8')) } catch { continue }
        const ts = rec && rec.ts ? Date.parse(rec.ts) : NaN
        if (!Number.isFinite(ts) || Date.now() - ts > maxAgeMs) continue
        const prov = String(rec.route || '').split('/')[0]
        if (home.includes(prov)) ok.push(id)
        else drift.push(`${id}:${prov}`)
    }
    if (drift.length) console.log(`sidecalls=DRIFT(${drift.join(',')})`)
    else if (ok.length) console.log('sidecalls=ok')
    // Nothing fresh: print nothing — the field is omitted from the pulse line,
    // like shots= and dns= omit when there is nothing to say.
}

if (cmd === 'write') cmdWrite()
else if (cmd === 'pulse') cmdPulse()
else { console.error('usage: laneconfig.mjs write|pulse ...'); process.exit(2) }