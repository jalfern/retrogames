// #1234 / #3072: claim liveness gates — offline, stubbed gh, no network.
//
//   npm run claimcheck
//
// The #1234 bug: holder() took the claimer from the newest `claimed` comment but
// measured age from ANY comment starting QA — so the "claim dead" strip that
// frees an item restarted its own 90-min lockout (observed live on #1221 at
// ~15:05Z: strip posted, claim refused "held by mini (newest QA comment 0
// min ago)"). Bookkeeping that frees (claim dead / yielding / waiting on Jon)
// must not extend the lockout.
//
// The #3072 bug (the fix's other half): the liveness regex then required the
// literal words claimed|checkpoint — and a lane that checkpoints in prose or
// sha form (`FORGE (b): ec760a3 — sim core live`, #3067, 2026-11-23) refreshed
// nothing. Live lanes were treated as dead and the warden re-kicked held items.
// Liveness is now ANY comment in the lane namespace except the three named
// releases, in all three readers (forge-claim.sh, qa-claim.sh, warden.sh).
//
// Layer A drives qa-claim.sh through a stub gh (fixture comment stream + POST
// capture), layer C drives forge-claim.sh — including the #3053 fixture
// verbatim. Layer B pins the registration and the three-file consistency.
// Mutant proof: restore the word-only regex in qa-claim.sh -> A1/A3 go red;
// narrow it in forge-claim.sh -> C1 goes red; drop the $freed1/$freed2 branch
// in any reader -> A9/C6 go red and the B tripwires go red.
//
// The #7173 bug (2026-12-13, #7140): the #1234 fix kept releases out of the
// liveness comment but never freed the claim — a released item stayed REFUSED
// for the rest of the 90-min window. A release now cancels the claim of the
// lane that posted it (A9-A12, C6-C7 pin the semantics; the B pins require
// the branch in all three readers).
//
// The #9312 bug (2026-12-20, #9308): a claim landed on an issue already
// CLOSED — slot a's forge-claim succeeded 10 s after lane d closed #9308,
// labeled the corpse `building` and burned a session on done work. Neither
// script read the issue state at all. Both now read it FIRST (before the
// squad fence, the holder fence and the resume path) and refuse CLOSED —
// fail-open on a gh error, the squadgate/gapdedup posture. D1-D6 pin the
// refusal, the nothing-posted proof, the ordering and the fail-open; B pins
// the block in both scripts, ahead of the label POST. The stub answers the
// state LOWERCASE, as GitHub does. Mutant proof: drop the state block from
// either script -> D1/D2 go red; reorder it after the resume path -> D3 goes
// red; make it fail-closed on a gh error -> D5 goes red; drop the case
// normalization -> D6 goes red. The mirror mistake (comparing against
// "CLOSED" literally while GitHub answers lowercase) turned D1-D4 red on the
// first cut of this fix — the live dry-run on #850 caught it before ship.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const script = join(here, 'qa-claim.sh')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const NOW = Date.now()
const minAgo = (m) => new Date(NOW - m * 60000).toISOString().replace(/\.\d{3}Z$/, 'Z')
const cmt = (body, min) => ({ body, created_at: minAgo(min) })

const STUB = `#!/bin/bash
method=GET; endpoint=""; body=""
shift
while [ $# -gt 0 ]; do
  case "$1" in
    -X) method="$2"; shift 2;;
    -f) case "$2" in body=*) body="\${2#body=}";; esac; method=POST; shift 2;;
    --paginate) shift;;
    --jq) shift 2;;
    --silent) shift;;
    *) endpoint="$1"; shift;;
  esac
done
case "$endpoint" in
  */labels*) echo "$method $endpoint" >> "$QA_STUB_LABELS";;
  *comments*)
    if [ "$method" = POST ]; then
      jq -nc --arg b "$body" --arg t "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '{body:$b,created_at:$t}' >> "$QA_STUB_STATE"
    else
      jq -s '.' "$QA_STUB_STATE"
    fi
    ;;
  *issues/[0-9]*)
    # #9312: the issue-state read the claim scripts do before anything else.
    # QA_STUB_STATE_FAIL=1 makes the read error out (the fail-open probe).
    if [ "\${QA_STUB_STATE_FAIL:-}" = "1" ]; then exit 1; fi
    echo "\${QA_STUB_ISSUE_STATE:-open}"
    ;;
esac
exit 0
`

function runScript(scriptPath, comments, lane, issueState = 'OPEN', stateFail = false) {
  const dir = mkdtempSync(join(tmpdir(), 'claimcheck-'))
  const state = join(dir, 'state.jsonl')
  const labels = join(dir, 'labels.log')
  writeFileSync(state, comments.map((c) => JSON.stringify(c)).join('\n') + (comments.length ? '\n' : ''))
  const stub = join(dir, 'gh')
  writeFileSync(stub, STUB, { mode: 0o755 })
  const done = (code, out) => ({
    code, out,
    posted: readFileSync(state, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).body),
    labels: existsSync(labels) ? readFileSync(labels, 'utf8').split('\n').filter(Boolean) : [],
  })
  try {
    const out = execFileSync('bash', [scriptPath, '900', lane, 'test plan'], {
      env: {
        ...process.env, GH: stub, QA_STUB_STATE: state, QA_STUB_LABELS: labels,
        QA_STUB_ISSUE_STATE: issueState, QA_STUB_STATE_FAIL: stateFail ? '1' : '',
      },
      encoding: 'utf8',
      timeout: 60000,
    })
    return done(0, out)
  } catch (e) {
    return done(e.status ?? -1, `${e.stdout || ''}${e.stderr || ''}`)
  }
}
const runClaim = (comments, node, issueState, stateFail) => runScript(script, comments, node, issueState, stateFail)

section('A. live behaviour via stubbed gh')

// A1 — THE BUG (#1221, 2026-10-29 ~15:05Z): strip frees mini's stale claim;
// studio must be able to claim immediately, not 90 min after the strip.
{
  const { code, out, posted } = runClaim([
    cmt('QA (mini): claimed 2026-10-29T11:38Z — plan: old', 200),
    cmt('QA (studio): claim dead — newest QA comment >90 min old; qa/x resumable.', 2),
  ], 'studio')
  ok(code === 0 && out.includes('CLAIMED #900 for studio'), `A1 strip then claim succeeds: code=${code} out=${out.trim()}`)
  ok(/no live comment for \d{2,} min/.test(posted[posted.length - 1] || ''),
    'A1 posted note cites the stale claimed age, not the strip age')
}

// A2 — a fresh foreign claim is still refused.
{
  const { code, out } = runClaim([cmt('QA (mini): claimed now-ish — plan: x', 5)], 'studio')
  ok(code === 1 && out.includes('REFUSED') && out.includes('held by mini'), `A2 live claim refused: code=${code}`)
}

// A3 — checkpoint keeps a claim alive (activity, not bookkeeping).
{
  const { code, out } = runClaim([
    cmt('QA (mini): claimed long ago — plan: x', 200),
    cmt('QA (mini): checkpoint. pushed branch qa/x', 10),
  ], 'studio')
  ok(code === 1 && out.includes('held by mini'), `A3 checkpoint extends liveness: code=${code}`)
}

// A4 — yielding is bookkeeping: frees, does not extend.
{
  const { code, out } = runClaim([
    cmt('QA (mini): claimed 2026-10-29T11:38Z — plan: x', 200),
    cmt('QA (mini): yielding to studio', 2),
  ], 'studio')
  ok(code === 0 && out.includes('CLAIMED'), `A4 yielding does not lock: code=${code}`)
}

// A5 — waiting-on-Jon frees too (5b removes building-qa at the same time).
{
  const { code } = runClaim([
    cmt('QA (mini): claimed ages ago — plan: x', 200),
    cmt('QA: waiting on Jon — review PR #999', 2),
  ], 'studio')
  ok(code === 0, `A5 waiting-on-Jon does not lock: code=${code}`)
}

// A6 — resume: own claim inside the window says "already yours", posts nothing.
{
  const { code, out } = runClaim([cmt('QA (studio): claimed recently — plan: x', 10)], 'studio')
  ok(code === 0 && out.includes('already yours'), `A6 own claim resumes: code=${code}`)
}

// A7 — clean issue claims and lands label+comment (post-and-recheck path).
{
  const { code, out } = runClaim([], 'studio')
  ok(code === 0 && out.includes('CLAIMED #900 for studio'), `A7 clean issue claims: code=${code}`)
}

// A8 — #1258 unified namespace: a BUILDER-held item blocks QA too (#878 says
// one lane per game; the whole-queue QA lane must still respect a builder).
{
  const { code, out } = runClaim([cmt('FORGE (b): claimed recently — plan: x', 5)], 'studio')
  ok(code === 1 && out.includes('REFUSED') && out.includes('held by b'), `A8 builder claim blocks QA: code=${code}`)
}

// A9 — THE BUG (#7173, 2026-12-13, #7140): a FRESH claim released by its
// author must free the item immediately. #1234 only kept releases out of the
// liveness comment, so mini's "claim dead" on #7140 left the item REFUSED for
// the rest of the 90-min window — releases freed nothing.
{
  const { code, out } = runClaim([
    cmt('QA (mini): claimed — plan: DFlash test', 25),
    cmt("QA (mini): claim dead — session ended for the DFlash test (Jon OK'd 2026-12-13); item is free.", 8),
  ], 'studio')
  ok(code === 0 && out.includes('CLAIMED #900 for studio'), `A9 fresh claim + release frees: code=${code} out=${out.trim()}`)
}

// A10 — a race yield cancels only the YIELDING lane's claim; the winner's
// newer claim still holds.
{
  const { code, out } = runClaim([
    cmt('QA (a): claimed — plan: x', 20),
    cmt('QA (b): claimed — plan: y', 10),
    cmt('QA (a): yielding to b', 5),
  ], 'studio')
  ok(code === 1 && out.includes('REFUSED') && out.includes('held by b'), `A10 race yield keeps the winner: code=${code}`)
}

// A11 — a release by a NON-holder frees nothing: the real holder keeps the item.
{
  const { code, out } = runClaim([
    cmt('QA (studio): claimed — plan: old', 30),
    cmt('QA (mini): claimed — plan: x', 25),
    cmt('QA (studio): yielding to mini', 8),
  ], 'gpu3090')
  ok(code === 1 && out.includes('REFUSED') && out.includes('held by mini'), `A11 foreign release frees nothing: code=${code}`)
}

// A12 — a checkpoint AFTER a release is liveness again (#3053): resuming a
// released claim re-holds the item; it is never free under the holder's feet.
{
  const { code, out } = runClaim([
    cmt('QA (mini): claimed — plan: x', 25),
    cmt('QA (mini): claim dead — item is free', 20),
    cmt('QA (mini): cafe123 — actually resuming; pushed branch qa/x', 5),
  ], 'gpu3090')
  ok(code === 1 && out.includes('held by mini'), `A12 checkpoint after release re-holds: code=${code}`)
}

section('C. forge-claim.sh — the same rule, builder side (#3072)')
const fscript = join(here, 'forge-claim.sh')
const runForge = (comments, slot, issueState, stateFail) => runScript(fscript, comments, slot, issueState, stateFail)

// C1 — #3053 verbatim (slot b on #3067, 2026-11-23): a sha-form checkpoint
// from the holder must hold the item; the other slot's claim is REFUSED.
// This is the exact fixture the word-only regex lost a live lane over.
{
  const { code, out } = runForge([
    cmt('FORGE (b): claimed 2026-11-23T21:01Z — plan: x', 200),
    cmt('FORGE (b): ec760a3 — sim core live. Canopy-drop frogmen: perch → coil → gravity drop.', 10),
  ], 'a')
  ok(code === 1 && out.includes('REFUSED') && out.includes('held by b'), `C1 sha checkpoint holds: code=${code} out=${out.trim()}`)
}

// C2 — the holder itself resumes on its own checkpoint ("already yours",
// no extra post) — step-1b resume must work off prose, not magic words.
{
  const { code, out, posted } = runForge([
    cmt('FORGE (a): claimed ages ago — plan: x', 200),
    cmt('FORGE (a): 7fbc06b — harness leg live', 10),
  ], 'a')
  ok(code === 0 && out.includes('already yours') && posted.length === 2,
    `C2 own checkpoint resumes silently: code=${code} posted=${posted.length}`)
}

// C3 — explicit releases stay releases in the builder namespace too.
{
  const { code, out } = runForge([
    cmt('FORGE (b): claimed ages ago — plan: x', 200),
    cmt('FORGE (b): yielding to a', 2),
  ], 'a')
  ok(code === 0 && out.includes('CLAIMED'), `C3 yielding does not lock: code=${code}`)
}

// C4 — the corpse path survives: a dead lane's last checkpoint still expires.
{
  const { code, out } = runForge([
    cmt('FORGE (b): claimed ages ago — plan: x', 200),
    cmt('FORGE (b): deadbeef — last gasp before the crash', 120),
  ], 'a')
  ok(code === 0 && out.includes('CLAIMED'), `C4 stale checkpoint expires (>90 min): code=${code}`)
}

// C5 — unified namespace, both directions: a QA checkpoint holds a builder off.
{
  const { code, out } = runForge([
    cmt('QA (mini): claimed ages ago — plan: x', 200),
    cmt('QA (mini): cafe123 — repro captured', 10),
  ], 'a')
  ok(code === 1 && out.includes('REFUSED') && out.includes('held by mini'), `C5 QA checkpoint holds builder: code=${code}`)
}

// C6 — #7173 builder-side mirror: a fresh builder claim released by its author
// frees immediately, same rule as the QA side (#1258: one namespace, one answer).
{
  const { code, out } = runForge([
    cmt('FORGE (b): claimed — plan: x', 25),
    cmt('FORGE (b): claim dead — session ended; item is free.', 8),
  ], 'a')
  ok(code === 0 && out.includes('CLAIMED'), `C6 builder fresh claim + release frees: code=${code}`)
}

// C7 — builder-side race: a yields, b's newer claim still holds.
{
  const { code, out } = runForge([
    cmt('FORGE (a): claimed — plan: x', 20),
    cmt('FORGE (b): claimed — plan: y', 10),
    cmt('FORGE (a): yielding to b', 5),
  ], 'a')
  ok(code === 1 && out.includes('REFUSED') && out.includes('held by b'), `C7 builder race yield keeps the winner: code=${code}`)
}

section('D. closed-issue refusal (#9312 — the #9308 corpse claim)')

// D1 — qa-claim.sh refuses a CLOSED issue: exit 1, the refusal message, and
// NO label, NO comment. The #9308 race labeled a closed issue `building` 10 s
// after its close and left the claim comment on the corpse. The state rides
// lowercase, as GitHub's API answers it.
{
  const { code, out, posted, labels } = runClaim([], 'studio', 'closed')
  ok(code === 1 && out.includes('refusing #900 — already closed'),
    `D1 qa refuses closed: code=${code} out=${out.trim()}`)
  ok(posted.length === 0 && labels.length === 0,
    `D1 qa posts nothing on a closed issue: posted=${posted.length} labels=${labels.length}`)
}

// D2 — forge-claim.sh, the same rule (#1258: one namespace, one answer).
{
  const { code, out, posted, labels } = runForge([], 'a', 'closed')
  ok(code === 1 && out.includes('refusing #900 — already closed'),
    `D2 forge refuses closed: code=${code} out=${out.trim()}`)
  ok(posted.length === 0 && labels.length === 0,
    `D2 forge posts nothing on a closed issue: posted=${posted.length} labels=${labels.length}`)
}

// D3 — the state check precedes the resume path: YOUR fresh claim on a CLOSED
// issue still refuses — "already yours" is never true on a corpse.
{
  const { code, out, posted } = runClaim([cmt('QA (studio): claimed recently — plan: x', 5)], 'studio', 'closed')
  const newClaims = posted.filter((b) => b.includes('test plan'))
  ok(code === 1 && out.includes('already closed') && newClaims.length === 0,
    `D3 closed beats resume: code=${code} out=${out.trim()}`)
}

// D4 — the state check precedes the holder fence: CLOSED + a foreign fresh
// claim refuses as closed, not as held — a closed issue has no holder to
// yield to, and the message must name the state.
{
  const { code, out } = runForge([cmt('FORGE (b): claimed recently — plan: x', 5)], 'a', 'closed')
  ok(code === 1 && out.includes('already closed') && !out.includes('REFUSED'),
    `D4 closed beats the holder fence: code=${code} out=${out.trim()}`)
}

// D5 — fail-open on a gh error reading the state (squadgate/gapdedup
// posture: a lookup blip must not brick every claim). The claim proceeds
// exactly as on an OPEN issue.
{
  const { code, out } = runClaim([], 'studio', 'open', true)
  ok(code === 0 && out.includes('CLAIMED #900 for studio'),
    `D5 state-read error fails open: code=${code} out=${out.trim()}`)
}

// D6 — the comparison is case-insensitive: an UPPERCASE "CLOSED" answer must
// refuse too. The first cut of this fix compared against "CLOSED" literally
// while GitHub answers lowercase — every real closed answer waved through;
// the live dry-run on #850 caught it before ship.
{
  const a = runClaim([], 'studio', 'CLOSED')
  const b = runForge([], 'a', 'CLOSED')
  ok(a.code === 1 && a.out.includes('already closed') && b.code === 1 && b.out.includes('already closed'),
    `D6 uppercase CLOSED also refuses: qa=${a.code} forge=${b.code}`)
}

section('B. wiring tripwires')
const claim = readFileSync(script, 'utf8')
const LIVE = '): (?!yielding|claim dead|waiting on Jon)'
ok(claim.includes(LIVE),
  'holder() liveness = any lane-namespace comment minus the three named releases (#3072)')
ok(!claim.includes('(claimed|checkpoint)'),
  'word-only liveness regex is gone (#3053: it starved a live lane on #3067)')
ok(!claim.includes('startswith("QA")'), 'holder() no longer ages from any QA-prefixed comment')
ok(/api -X DELETE .*labels\/game-queue|for l in game-queue next steer/.test(claim),
  'qa-claim strips queue labels when QA takes a queue item (#1258 whole queue)')
const fclaim = readFileSync(join(here, 'forge-claim.sh'), 'utf8')
ok(fclaim.includes('^(QA|FORGE)') && fclaim.includes('labels[]=building'),
  'forge-claim.sh exists and shares the unified liveness namespace (#1258)')
ok(fclaim.includes(LIVE), 'forge-claim.sh measures the same liveness as qa-claim.sh (#3072)')
ok(!fclaim.includes('(claimed|checkpoint)'), 'no word-only liveness regex in forge-claim.sh (#3072)')
// #9312: both scripts read the issue state and refuse CLOSED — ahead of the
// label POST, or the corpse claim returns.
ok(claim.includes('ISSUE_STATE') && claim.includes('already closed'),
  'qa-claim.sh reads the issue state and refuses CLOSED (#9312)')
ok(fclaim.includes('ISSUE_STATE') && fclaim.includes('already closed'),
  'forge-claim.sh reads the issue state and refuses CLOSED (#9312)')
ok(claim.indexOf('already closed') < claim.indexOf('labels[]=building'),
  'qa-claim state check precedes the label POST (#9312)')
ok(fclaim.indexOf('already closed') < fclaim.indexOf('labels[]=building'),
  'forge-claim state check precedes the label POST (#9312)')
const wardenSrc = readFileSync(join(here, 'warden.sh'), 'utf8')
// #8724 defect 2: warden's holder program moved to scripts/lib/holder.jq —
// ONE fragment shared by the kick path and the plan-time holder_live
// prefetch. The "three readers, one regex" law (#3072) reads warden's seat
// from the fragment; lanecheck F7 pins that warden actually invokes it.
const holderSrc = readFileSync(join(here, 'lib', 'holder.jq'), 'utf8')
ok(holderSrc.includes(LIVE),
  'warden kick_slot measures the same liveness rule — three readers, one regex (#3072; warden seat = lib/holder.jq, #8724)')
// #7173: a release FREES the item it names (LANES.md dead-claim law) — in all
// three readers, or a released item stays un-claimable / un-kickable for 90 min.
ok(claim.includes('$freed1') && claim.includes('$freed2'),
  'qa-claim.sh holder() has the #7173 release-frees branch')
ok(fclaim.includes('$freed1') && fclaim.includes('$freed2'),
  'forge-claim.sh holder() has the same #7173 branch (#1258: one namespace, one answer)')
ok(holderSrc.includes('$freed1') && holderSrc.includes('$freed2'),
  'warden kick_slot reads the #7173 branch too — a released item never trips target-held (lib/holder.jq, #8724)')
ok(wardenSrc.includes('target-held-live') && wardenSrc.includes('pgrep -f "$HPAT"') && wardenSrc.includes('lane_driven "$HDEV"'),
  'warden skip-kicks when a comment-stale holder is provably alive (session pgrep / pinned port) (#3072)')
const forgeMd = readFileSync(join(here, 'LANES.md'), 'utf8')
ok(forgeMd.includes('FORGE (<slot>): checkpoint <sha>'),
  'LANES.md prescribes the checkpoint shape every reader agrees on (#3072)')
const pkg = readFileSync(join(here, '..', 'package.json'), 'utf8')
ok(pkg.includes('"claimcheck"'), 'package.json carries the claimcheck alias')
const checks = readFileSync(join(here, 'checks.mjs'), 'utf8')
ok(checks.includes("'claimcheck'"), 'checks.mjs CORE replays claimcheck nightly')
const ci = readFileSync(join(here, '..', '.github', 'workflows', 'ci.yml'), 'utf8')
ok(ci.includes('npm run claimcheck'), 'ci.yml static job runs claimcheck')
const playbook = readFileSync(join(here, 'LANES.md'), 'utf8')
ok(playbook.includes('claimed') && playbook.includes('#1234'),
  'LANES.md states the liveness rule')

console.log(`\x1b[1m\nclaimcheck: ${pass} gates, ${fails.length} failures\x1b[0m`)
for (const f of fails) console.error(`FAIL ${f}`)
process.exit(fails.length ? 1 : 0)
