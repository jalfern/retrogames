#!/usr/bin/env node
// laneconfigcheck.mjs — #8443: the per-lane project config that keeps every
// request a lane makes on that lane's OWN model server.
//
// Black-box: spawns scripts/lib/laneconfig.mjs the way the launch scripts do
// and proves, per lane kind (forge slots a–e + critic fires, QA nodes):
//   A. write stamps model AND small_model with the lane's route (the fix —
//      side calls follow small_model), permissions survive, a route record
//      lands for the pulse, and NO non-M3 lane can name an M3 Studio server
//      (omlx and its taps) — "the M3 Studio received nothing from a
//      non-M3 lane", at the config level;
//   B. pulse answers sidecalls=ok over healthy records, names a DRIFT when a
//      lane's provider serves another machine, ignores stale/unknown records,
//      and omits the field when nothing is fresh (fail-open);
//   C. fail-open edges: empty route rides the template's own model (the
//      direct no-tap case), a missing template or a bad route writes nothing
//      and exits 0, and the atomic write leaves no litter;
//   D. repo hygiene: the generated opencode.json is gitignored (the main
//      checkout's tree stays clean — a dirty tracked file is a corpse), the
//      template is tracked and not ignored;
//   E. wiring: both launch scripts call the lib BEFORE `opencode run`, and the
//      warden's pulse reads the records.
//
// Prove-it-can-fail: delete the `small_model: route` stamp in laneconfig.mjs
// (or one HOMES entry) and this goes red on A/B — recorded in the PR that
// shipped it (#8443).

import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const LIB = join(ROOT, 'scripts', 'lib', 'laneconfig.mjs')
const TPL_PATH = join(ROOT, 'opencode.template.json')

let fails = 0
const ok = (cond, name) => {
    if (cond) console.log(`ok ${name}`)
    else { fails++; console.log(`FAIL ${name}`) }
}

const tpl = JSON.parse(readFileSync(TPL_PATH, 'utf8'))
// The model NAME as forge.sh/forge-qa.sh read it from the template: everything
// after the provider prefix (${M#*/}).
const MODEL_NAME = String(tpl.model || '').split('/').slice(1).join('/')
// Providers served by the M3 Studio's own server (:8000 and its taps). A lane
// whose model runs elsewhere must never name one of these — that is the #8443
// bug (every side call landing on the M3 Studio).
const M3_SERVERS = ['omlx', 'omlxtap', 'omlxtapb', 'omlxtapstudio']
// One route per lane kind, mirroring what forge.sh / forge-qa.sh compute today.
const LANES = [
    { id: 'a', route: `omlxtap/${MODEL_NAME}`, m3: true },
    { id: 'b', route: `omlx/${MODEL_NAME}`, m3: true }, // the direct no-tap ride
    { id: 'c', route: `omlxm5/${MODEL_NAME}`, m3: false },
    { id: 'd', route: `omlxtapd/${MODEL_NAME}`, m3: false },
    { id: 'e', route: `omlxtape/${MODEL_NAME}`, m3: false },
    { id: 'studio', route: `omlxtapstudio/${MODEL_NAME}`, m3: true },
    { id: 'mini', route: `omlxmini/${MODEL_NAME}`, m3: false },
    { id: 'mini2', route: `omlxmini/${MODEL_NAME}`, m3: false },
    { id: 'mbp', route: 'omlxmbp/Qwen3.8-27B-oQ4e-mtp', m3: false },
    { id: 'builder', route: `omlx/${MODEL_NAME}`, m3: true },
    { id: 'gpu3090', route: 'gpu3090/qwen4-35b-a3b-lane', m3: false },
]

const dir = mkdtempSync(join(tmpdir(), 'laneconfig-'))
const tplCopy = join(dir, 'template.json')
writeFileSync(tplCopy, JSON.stringify(tpl, null, 2))
const records = join(dir, 'records')
const run = (args) => spawnSync('node', [LIB, ...args], { encoding: 'utf8' })

// --------------------------------------- A. per-lane write --------------------
for (const lane of LANES) {
    const out = join(dir, `oc-${lane.id}.json`)
    const r = run(['write', '--template', tplCopy, '--out', out, '--route', lane.route, '--id', lane.id, '--records', records])
    ok(r.status === 0, `A/${lane.id}: write exits 0`)
    const cfg = JSON.parse(readFileSync(out, 'utf8'))
    ok(cfg.model === lane.route, `A/${lane.id}: model = the lane route`)
    ok(cfg.small_model === lane.route, `A/${lane.id}: small_model = the lane route — side calls follow it off the M3 Studio`)
    // Everything the template carries that is NOT the two stamped keys survives
    // the trip — the guard-rail `permission` block above all (deep-compare, so
    // a renamed or new template key cannot pass vacuously).
    const { model: _tm, small_model: _ts, ...tplRest } = tpl
    const { model: _cm, small_model: _cs, ...cfgRest } = cfg
    ok(JSON.stringify(tplRest) === JSON.stringify(cfgRest), `A/${lane.id}: the template's guard rails survive the trip`)
    const prov = lane.route.split('/')[0]
    const inM3 = M3_SERVERS.includes(prov)
    ok(lane.m3 ? inM3 : !inM3, `A/${lane.id}: provider ${prov} ${lane.m3 ? 'serves the lane home (M3 Studio)' : 'is NOT an M3 Studio server'}`)
    let rec = null
    try { rec = JSON.parse(readFileSync(join(records, `route-${lane.id}.json`), 'utf8')) } catch { /* below */ }
    ok(rec && rec.id === lane.id && rec.route === lane.route && typeof rec.ts === 'string', `A/${lane.id}: route record written for the pulse`)
}

// --------------------------------------- B. pulse -----------------------------
let r = run(['pulse', '--records', records])
ok(r.stdout.trim() === 'sidecalls=ok', 'B1: pulse over all-lane records answers sidecalls=ok')

const cRec = join(records, 'route-c.json')
writeFileSync(cRec, JSON.stringify({ id: 'c', route: 'omlx/Qwen4', ts: new Date().toISOString() }))
r = run(['pulse', '--records', records])
ok(r.stdout.trim() === 'sidecalls=DRIFT(c:omlx)', 'B2: a lane whose provider serves another machine answers DRIFT')

writeFileSync(cRec, JSON.stringify({ id: 'c', route: 'omlx/Qwen4', ts: new Date(Date.now() - 48 * 3600e3).toISOString() }))
r = run(['pulse', '--records', records])
ok(r.stdout.trim() === 'sidecalls=ok', 'B3: a record older than --max-age-h is ignored')

writeFileSync(join(records, 'route-zzz.json'), JSON.stringify({ id: 'zzz', route: 'nope/never', ts: new Date().toISOString() }))
r = run(['pulse', '--records', records])
ok(r.stdout.trim() === 'sidecalls=ok', 'B4: an id the home map does not know stays quiet (never a false alarm)')

const empty = join(dir, 'empty')
mkdirSync(empty)
r = run(['pulse', '--records', empty])
ok(r.status === 0 && r.stdout.trim() === '', 'B5: no fresh records -> no field (fail-open, like shots=/dns=)')

// --------------------------------------- C. fail-open edges --------------------
const outDirect = join(dir, 'direct.json')
run(['write', '--template', tplCopy, '--out', outDirect, '--route', ''])
const cfgDirect = JSON.parse(readFileSync(outDirect, 'utf8'))
ok(cfgDirect.small_model === tpl.model && cfgDirect.model === tpl.model, 'C1: empty route rides the template model (direct = its own machine)')

const outNoTpl = join(dir, 'notpl.json')
r = run(['write', '--template', join(dir, 'nope.json'), '--out', outNoTpl])
ok(r.status === 0 && !existsSync(outNoTpl), 'C2: missing template -> fail-open, nothing written')

const outBad = join(dir, 'bad.json')
r = run(['write', '--template', tplCopy, '--out', outBad, '--route', 'garbage'])
ok(r.status === 0 && !existsSync(outBad), 'C3: a route that is not provider/model -> fail-open, nothing written')

ok(readdirSync(dir).every((f) => !f.includes('.tmp')), 'C4: the atomic write leaves no .tmp litter')

// --------------------------------------- D. repo hygiene -----------------------
ok(spawnSync('git', ['check-ignore', '-q', 'opencode.json'], { cwd: ROOT }).status === 0, 'D1: the generated opencode.json is gitignored — the tree stays clean')
ok(spawnSync('git', ['ls-files', '--error-unmatch', 'opencode.template.json'], { cwd: ROOT }).status === 0, 'D2: the template is tracked')
ok(spawnSync('git', ['check-ignore', '-q', 'opencode.template.json'], { cwd: ROOT }).status !== 0, 'D3: the template is NOT ignored')

// --------------------------------------- E. wiring -----------------------------
const forgeSh = readFileSync(join(ROOT, 'scripts', 'forge.sh'), 'utf8')
ok(forgeSh.includes('laneconfig.mjs') && forgeSh.includes('write --template') && forgeSh.includes('--id "$SLOT"') && forgeSh.includes('--out "$REPO/opencode.json"'),
    'E1: forge.sh writes the lane config (id = slot)')
ok(forgeSh.indexOf('laneconfig.mjs') < forgeSh.indexOf('/opt/homebrew/bin/opencode run'), 'E1b: forge.sh writes it BEFORE opencode run reads it')
const qaSh = readFileSync(join(ROOT, 'scripts', 'forge-qa.sh'), 'utf8')
ok(qaSh.includes('laneconfig.mjs') && qaSh.includes('--id "$NODE"') && qaSh.indexOf('laneconfig.mjs') < qaSh.indexOf('/opt/homebrew/bin/opencode run'),
    'E2: forge-qa.sh writes the lane config (id = node) before the launch')
const wardSh = readFileSync(join(ROOT, 'scripts', 'warden.sh'), 'utf8')
ok(wardSh.includes('laneconfig.mjs') && wardSh.includes('pulse --records') && wardSh.includes('SIDECALLS'), 'E3: the warden pulse reads the route records')

rmSync(dir, { recursive: true, force: true })
console.log(fails ? `laneconfigcheck: ${fails} FAIL` : 'laneconfigcheck: all green')
process.exit(fails ? 1 : 0)