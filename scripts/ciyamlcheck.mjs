// ciyamlcheck — parse every GitHub workflow file BEFORE pushing it (#1676 hole 2),
// and pin the one composition the sweep class depends on (#13400).
//
// Why: both pushes of forge/watch-phone (runs 1685/1688) carried a duplicated
// YAML mapping key (`if:` twice on one step, from an auto-merge). GitHub refused
// to parse ci.yml, produced ZERO check-runs, and every rule-5 "poll until
// static == SUCCESS" loop sat in Pending forever — it cannot distinguish
// "queued" from "workflow never started". A machine-merge that edits ci.yml
// must never learn that from a silent CI.
//
// js-yaml throws on parse errors AND on duplicated mapping keys (the exact
// shape of the incident), so a plain parse is the whole gate.
//
// #13400 composition pin: `npm run gapclosurecheck` must run UNCONDITIONALLY
// in ci.yml's static job — no `if:` gate of any shape. The sweep is ~1 s,
// pure text, offline, node-builtins-only; the KEYS-core gate it shed skipped
// exactly the PRs it exists to catch: game-only diffs (no 'core' key) and
// README-only diffs (docs=true — the act that writes a phantom bullet).
// #13393 merged the Excitebike phantom green through that hole. A ci.yml
// edit always fans out to every scope (ciscope: ci.yml -> all:true,
// docs:false), so this pin — run in the non-docs slot — always faces the
// regression path.
//
// Usage: npm run ciyamlcheck            — check .github/workflows/*.{yml,yaml}
//        npm run ciyamlcheck -- --selftest  — prove the checker can fail
// (the default run does the selftest first, so a linter that stops throwing
// on duplicate keys reddens CI too.)

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { load } from 'js-yaml'

const WF_DIR = '.github/workflows'

function checkText(text, name) {
  try {
    load(text, { json: false })
    return null
  } catch (e) {
    return `${name}: ${e.message.split('\n')[0]}`
  }
}

// #13400: the sweep's wiring law — ci.yml's static job runs gapclosurecheck
// with no `if:` of any shape. Parse errors are checkText's job; here the
// document is assumed parseable.
function compositionCheck(text, name) {
  let doc
  try {
    doc = load(text, { json: false })
  } catch (e) {
    return `${name}: unparseable, composition not judged (${e.message.split('\n')[0]})`
  }
  const steps = doc?.jobs?.static?.steps ?? []
  const step = steps.find((s) => typeof s?.run === 'string' && s.run.includes('gapclosurecheck'))
  if (!step) {
    return `${name}: the static job runs no gapclosurecheck step — the phantom-work sweep (#9710) went missing from the merge gate (#13400)`
  }
  if (step.if !== undefined) {
    return `${name}: the gapclosurecheck step carries an if: gate (${String(step.if).trim()}) — the sweep must face EVERY PR, game-only and README-only included (#13400)`
  }
  return null
}

// Red-proof (#1575 lesson): a checker that cannot fail is not a checker.
// The BAD fixture is the exact runs-1685 shape — one step, two `if:` keys.
// The composition fixtures are the #13400 shape: the re-gated step and the
// missing step must both red.
function selftest() {
  const ok = 'jobs:\n  j:\n    steps:\n      - run: x\n        if: a == b\n'
  const bad = 'jobs:\n  j:\n    steps:\n      - run: x\n        if: a == b\n        if: c == d\n'
  const okErr = checkText(ok, 'selftest-valid')
  const badErr = checkText(bad, 'selftest-dup-if')
  if (okErr) { console.error(`FAIL selftest: valid YAML rejected — ${okErr}`); return false }
  if (!badErr) { console.error('FAIL selftest: duplicated `if:` key ACCEPTED — gate is dead'); return false }
  const compOk = compositionCheck('jobs:\n  static:\n    steps:\n      - run: npm run gapclosurecheck\n', 'selftest-comp')
  if (compOk) { console.error(`FAIL selftest: unconditional gapclosurecheck rejected — ${compOk}`); return false }
  const compGated = compositionCheck("jobs:\n  static:\n    steps:\n      - run: npm run gapclosurecheck\n        if: contains(fromJSON(env.KEYS), 'core')\n", 'selftest-comp')
  if (!compGated) { console.error('FAIL selftest: re-gated gapclosurecheck ACCEPTED — composition pin is dead (#13400)'); return false }
  const compMissing = compositionCheck('jobs:\n  static:\n    steps:\n      - run: npm run rostersync\n', 'selftest-comp')
  if (!compMissing) { console.error('FAIL selftest: missing gapclosurecheck step ACCEPTED — composition pin is dead (#13400)'); return false }
  return true
}

const doSelftest = process.argv.includes('--selftest')
if (!selftest()) process.exit(1)
if (doSelftest) { console.log('ciyamlcheck selftest: ok (valid parses, duplicated if: rejected)'); process.exit(0) }

let files
try {
  files = readdirSync(WF_DIR).filter((f) => /\.(yml|yaml)$/i.test(f)).sort()
} catch (e) {
  console.error(`ciyamlcheck: cannot read ${WF_DIR}: ${e.message}`)
  process.exit(1)
}
if (files.length === 0) { console.error(`ciyamlcheck: ${WF_DIR} holds no workflow files — suspicious`); process.exit(1) }

const errors = []
for (const f of files) {
  const text = readFileSync(join(WF_DIR, f), 'utf8')
  const err = checkText(text, f)
  if (err) errors.push(err)
  // #13400: the sweep's wiring law lives in ci.yml's static job only.
  if (f === 'ci.yml') {
    const compErr = compositionCheck(text, f)
    if (compErr) errors.push(compErr)
  }
}
if (errors.length) {
  console.error(`ciyamlcheck: ${errors.length} workflow problem(s):`)
  errors.forEach((e) => console.error(`  ${e}`))
  console.error('A workflow GitHub cannot parse produces NO check-runs — every rule-5')
  console.error('static-wait loop spins blind on it (#1676). Fix the YAML, push again.')
  process.exit(1)
}
console.log(`ciyamlcheck: ${files.length} workflow file(s) parse clean (duplicate-key strict mode on) + gapclosurecheck ungated in static (#13400)`)
