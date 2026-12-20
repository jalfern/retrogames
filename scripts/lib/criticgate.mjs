// criticgate.mjs — the merge-gate half of the #7781 critic step.
//
// The critic posts its verdict ON the PR (scripts/critic.mjs judge --post);
// this gate reads it back at merge time. It lives inside scripts/forge-merge.sh
// because lanes merge their own PRs (#7781 item 7): a verdict that only a
// lane chooses to read is not a gate.
//
//   1. not a squad slice (no `squad:<game>` label on the PR, and none on any
//      closing issue either — #9149)  -> SKIP, exit 0
//   2. squad slice, nothing a player can see                   -> SKIP, exit 0
//      (how that is decided: a PR is player-visible when ANY changed file is
//      under src/ or public/ — everything that ships to the browser. Tests,
//      harness, docs, CI and lockfiles are not: scripts/**, docs/**, .github/**,
//      package.json, *.md, STATE.md. A PR whose diff is entirely non-visible
//      skips the critic, and the gate says so on stdout.)
//   3. visible squad slice, newest trusted CRITIC marker at the CURRENT head:
//        CRITIC: PASS   -> exit 0, merge may proceed
//        CRITIC: REJECT -> exit 1, the merge is BLOCKED (#7781 item 7). Three
//          rejects on one slice: the lane takes another slice and the PR stays
//          open with the verdicts — #8522 item 3: rejections never park work
//          on Jon (no `waiting-jon`, no question); the gate only names that
//          rule when it sees the third reject.
//        missing / stale head / unreadable -> exit 2: the critic runs on every
//          squad merge, so a visible squad PR without a fresh verdict never
//          merges (same shape as #3120: silence never merges).
//        #8462: a marker whose store record proves ZERO successful judge
//          calls is an infrastructure artifact — no judgment was rendered —
//          so it is dropped from the verdict pick and the reject count, and
//          the merge reads "no verdict" (exit 2): silence never gates. An
//          unverifiable marker (no store line, hash mismatch) keeps the
//          conservative read: a REJECT that merely exists still blocks.
//
// Trust: only comments whose author is OWNER/MEMBER/COLLABORATOR count — the
// repo is public, and a stranger-shaped "CRITIC: PASS" must not open a merge
// (the trust gate's shape: a label is approval because only collaborators can
// add labels; the same goes for the marker).
//
// #7995 item 5 — a comment is not a verdict: every lane posts as the same
// account on the same machine, so author trust alone let a build lane open
// its own merge with a hand-written PASS. A PASS marker must now be
// STORE-BACKED: judge files the verdict record under
// $FORGE_SQUAD_STORE/<slug>/verdicts/<head>/ and posts `store:` + `sha256:`
// lines; this gate re-reads that file, re-hashes it and checks the record's
// verdict/head/pr against the marker. A record that is missing, mismatched or
// for another PR never merges. REJECT keeps blocking as before — the safe
// direction needs no proof (and a REJECT that merely exists is already the
// conservative read).
//
// #8342/#8459 — the automated-evidence class: when the slice's meta names
// `evidence: automated` + `check: <npm alias>` (the DOM-UI slices the canvas
// pair-leg cannot see — the recorder tiles the game canvas, so a DOM delta is
// byte-identical and the visual leg reads SAME mechanically), the verdict
// source is the EVIDENCE record instead: store-backed under
// <slug>/evidence/<head>/, re-hashed, bound to THIS PR, THIS head and the
// slice's named check (validateEvidenceRecord, lib/evidence.mjs). The
// conservative direction is kept: a trusted CRITIC: REJECT at the current head
// NEWER than the evidence still blocks, and a REJECT with no evidence at all
// blocks as today. The slice meta is read from the closing issue (the judge's
// own GraphQL source); unreadable meta -> the automated path is simply not
// taken (fail-closed to the logic above).
// #8522 item 4 extends the class to `evidence: measured` — a slice whose
// change is a measured number (speed, time to recover, hills crested) passes
// on the posted before/after numbers from its pinned check, same machinery.
//
// usage: criticgate.mjs [<pr>] [--repo owner/name]
// (no <pr>: gh infers the PR from the current branch — the forge-merge shape;
//  with --repo and no positional, real gh refuses, so the repo flag is only
//  passed through when a positional exists.)
//
// Exit codes: 0 merge may proceed (skip or PASS) — 1 REJECT — 2 no verdict /
// stale / unreadable. This gate FAILS CLOSED: it is the quality gate Jon put
// on squad merges; an unreadable PR is not a licence to merge.

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { zeroCallRecord } from './zerocall.mjs'
import { validateEvidenceRecord } from './evidence.mjs'
import { parseSliceMeta } from './squadplan.mjs'

const GH = process.env.GH || 'gh'
const argv = process.argv.slice(2)
const flag = (name) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : null
}
const pos = argv.filter((a, i) => !a.startsWith('--') && !(argv[i - 1] || '').startsWith('--'))
const repo = flag('repo') || process.env.REPO || 'jalfern/retrogames'
const prArg = pos[0] || ''

const gh = (args, opts = {}) => execFileSync(GH, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 32 * 1024 * 1024, ...opts })

const skip = (why) => { console.log(`criticgate: SKIP — ${why}`); process.exit(0) }
const block = (code, why) => { console.error(`criticgate: ${why}`); process.exit(code) }

let view
try {
  const args = ['pr', 'view', '--json', 'number,labels,files,headRefOid']
  if (prArg) args.splice(2, 0, String(prArg).replace(/^#/, ''))
  if (prArg && flag('repo')) args.push('--repo', repo)
  view = JSON.parse(gh(args))
} catch (e) {
  // One retry, then fail closed: an unreadable PR is not a licence to merge.
  try {
    const args = ['pr', 'view', '--json', 'number,labels,files,headRefOid']
    if (prArg) args.splice(2, 0, String(prArg).replace(/^#/, ''))
    if (prArg && flag('repo')) args.push('--repo', repo)
    view = JSON.parse(gh(args))
  } catch (e2) {
    block(2, `cannot read the PR (${String(e2.message).split('\n')[0].slice(0, 120)}) — refusing to merge without a critic verdict (#7781; #3120: silence never merges)`)
  }
}

// #9149: the squad signal can live on the CLOSING ISSUE's own labels, not
// just the PR's — the claim/director labels the issue `squad:<game>`, and a
// lane that runs forge-merge before kicking its seat leaves the PR unlabeled
// (the #9147 shape: a player-visible slice merged on SKIP — the gate was
// fail-open exactly when the lane forgot the step the gate exists to enforce).
// The closing issues are resolved ONCE here (with their labels); the
// slice-meta read below reuses the same nodes. An unreadable answer falls
// back to the PR's own labels (today's logic): the gate fails closed on the
// VERDICT side, and a transport hiccup must not block every label-less PR in
// the fleet.
let closingIssues = []
try {
  const [owner, name] = repo.split('/')
  const q = 'query($owner:String!,$name:String!,$num:Int!){repository(owner:$owner,name:$name){pullRequest(number:$num){closingIssuesReferences(first:10){nodes{number labels(first:10){nodes{name}}}}}}}'
  const res = JSON.parse(gh(['api', 'graphql', '-f', `query=${q}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `num=${view.number}`]))
  closingIssues = res?.data?.repository?.pullRequest?.closingIssuesReferences?.nodes || []
} catch { closingIssues = [] }

const labels = (view.labels || []).map((l) => l.name || l)
const prSquad = labels.find((l) => l.startsWith('squad:')) || null
const issueSquad = (() => {
  for (const i of closingIssues) {
    const l = ((i.labels && i.labels.nodes) || []).map((x) => x.name || x).find((x) => x.startsWith('squad:'))
    if (l) return { label: l, issue: i.number }
  }
  return null
})()
const squad = prSquad || (issueSquad && issueSquad.label) || null
if (!squad) skip(`not a squad slice (no squad:<game> label on the PR${closingIssues.length ? ' or its closing issue(s)' : ''}) — the critic does not gate it`)
// Where the signal came from, said in the refusal a forgetting lane reads.
const squadVia = !prSquad && issueSquad
  ? ` — the squad signal came from closing issue #${issueSquad.issue}'s label, not the PR's (#9149)`
  : ''

const files = (view.files || []).map((f) => f.path || f)
const visible = files.some((p) => /^(src|public)\//.test(p))
if (!visible) skip(`squad slice "${squad}" changes nothing a player can see (no src/ or public/ files in ${files.length} changed) — the critic skips it (#7781 item 7)`)

// Comments: the marker lives on the PR. The api path carries author_association
// (pr view's comments field does not), so the trust filter is honest.
let comments = []
try {
  // The API field is created_at (snake_case); aliasing it to createdAt keeps
  // the downstream shape. Selecting a missing field left every marker's `at`
  // null, so the newest-first sort tied and the OLDEST verdict gated the merge
  // (found on PR #7968: a fresh store-backed PASS lost to a stale REJECT).
  comments = JSON.parse(gh(['api', `repos/${repo}/issues/${view.number}/comments`, '--jq', '[.[] | {body, createdAt: .created_at, author_association, user: .user.login}]']))
} catch (e) {
  block(2, `cannot read the PR's comments (${String(e.message).split('\n')[0].slice(0, 120)}) — refusing to merge without a critic verdict (#7781)`)
}

const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])
const markers = comments
  .filter((c) => TRUSTED.has((c.author_association || '').toUpperCase()))
  .map((c) => {
    const m = /^\s*CRITIC:\s*(PASS|REJECT)\b/i.exec(c.body || '')
    if (!m) return null
    const head = /^head:\s*([0-9a-f]{7,40})/im.exec(c.body || '')
    const store = /^store:\s*(\S+)/im.exec(c.body || '')
    const sha = /^sha256:\s*([0-9a-f]{64})/im.exec(c.body || '')
    return {
      verdict: m[1].toUpperCase(), head: head ? head[1].toLowerCase() : null,
      store: store ? store[1] : '', sha256: sha ? sha[1].toLowerCase() : '',
      at: c.createdAt, body: c.body,
    }
  })
  .filter(Boolean)
  .sort((a, b) => String(b.at).localeCompare(String(a.at)))

// #8462: a marker whose store record proves a judge fire with ZERO
// successful calls rendered no judgment — it is infrastructure failure, and
// silence never gates (#3120's shape). Such markers are dropped from the
// verdict pick AND the reject count; the merge then reads "no verdict" and
// the seat re-fires at the same head. A marker with no store line, or a
// record that is missing/unreadable/hash-mismatched, is never PROVEN an
// artifact — it keeps the conservative read (a REJECT that merely exists
// still blocks, per the #7995 law above).
const storeRoot = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')
const artifacts = markers.filter((m) => zeroCallRecord(storeRoot, m.store, m.sha256))
const trusted = markers.filter((m) => !artifacts.includes(m))

// #8342/#8459: the automated-evidence path. The EVIDENCE markers (trusted
// authors only — the trust gate's shape) and the slice's meta decide whether
// this merge is judged on an automated-check record instead of the canvas
// pair-leg. Unreadable meta -> not the class -> the logic below stands.
const evidenceMarkers = comments
  .filter((c) => TRUSTED.has((c.author_association || '').toUpperCase()))
  .map((c) => {
    if (!/^\s*EVIDENCE:\s*(automated|measured)\b/i.test(c.body || '')) return null
    const head = /^head:\s*([0-9a-f]{7,40})/im.exec(c.body || '')
    const store = /^store:\s*(\S+)/im.exec(c.body || '')
    const sha = /^sha256:\s*([0-9a-f]{64})/im.exec(c.body || '')
    const check = /^check:\s*(\S+)/im.exec(c.body || '')
    return {
      head: head ? head[1].toLowerCase() : null,
      store: store ? store[1] : '', sha256: sha ? sha[1].toLowerCase() : '',
      check: check ? check[1] : '', at: c.createdAt,
    }
  })
  .filter(Boolean)
  .sort((a, b) => String(b.at).localeCompare(String(a.at)))

let sliceMeta = null
if (closingIssues.length) {
  // #9149: the closing issues were resolved at the top (with their labels);
  // the meta still reads the FIRST closing issue's body, as before.
  try {
    sliceMeta = parseSliceMeta(gh(['api', `repos/${repo}/issues/${closingIssues[0].number}`, '--jq', '.body']))
  } catch { sliceMeta = null }
}

const autoEvidence = !!sliceMeta
  && ['automated', 'measured'].includes(String(sliceMeta.evidence || '').trim().toLowerCase())
  && /^[\w:-]+$/.test(String(sliceMeta.check || '').trim())
const evClass = autoEvidence ? String(sliceMeta.evidence).trim().toLowerCase() : ''

if (autoEvidence) {
  const check = String(sliceMeta.check).trim()
  const head = String(view.headRefOid || '').toLowerCase()
  const headOk = (h) => !h || !head || head.startsWith(h) || h.startsWith(head)
  const newestEvidence = evidenceMarkers[0] || null
  // The conservative direction (#7995): a trusted CRITIC: REJECT at the
  // current head that is NEWER than the evidence — or any of them when there
  // is no evidence yet — still blocks. A stale-head REJECT is not a judgment
  // on this code and never gates (today's law).
  const reject = trusted.find((m) => m.verdict === 'REJECT' && headOk(m.head))
  if (reject && (!newestEvidence || String(reject.at) > String(newestEvidence.at))) {
    const rejects = trusted.filter((m) => m.verdict === 'REJECT').length
    console.error(`criticgate: CRITIC: REJECT at head ${reject.head || head.slice(0, 7)} is newer than the ${evClass} evidence — the merge is BLOCKED (#7781 item 7; #8342 keeps the conservative direction: a safe direction needs no proof)`)
    if (rejects >= 3) console.error('criticgate: three rejects on this slice — the lane takes another slice and the PR stays open with these verdicts; nothing parks on Jon (#8522 item 3). It does not sit.')
    process.exit(1)
  }
  if (!newestEvidence) {
    block(2, `squad slice "${squad}" names ${evClass} evidence (check "${check}") but the PR carries no EVIDENCE marker — run scripts/critic.mjs evidence --pr ${view.number} --store <slug> from the PR branch's worktree; on this class the check IS the judgment (#8342; #8522 item 4)`)
  }
  if (newestEvidence.head && head && !head.startsWith(newestEvidence.head) && !newestEvidence.head.startsWith(head)) {
    block(2, `the newest EVIDENCE marker is at head ${newestEvidence.head} — this PR's head is ${head.slice(0, 7)}; stale evidence never gates a merge. Re-run: scripts/critic.mjs evidence --pr ${view.number} --store <slug>`)
  }
  const v = validateEvidenceRecord({ storeRoot, storeRel: newestEvidence.store, sha256: newestEvidence.sha256, pr: view.number, headSha: head, check })
  if (!v.ok) block(2, `the ${evClass}-evidence record does not verify — ${v.why}`)
  console.log(`criticgate: PASS at head ${(newestEvidence.head || head).slice(0, 7)} — ${evClass} evidence (check "${check}": the store record re-hashed and bound to this PR, this head and the slice's named check — #8342; #8522 item 4) — squad slice "${squad}" may merge`)
  process.exit(0)
}

if (!trusted.length) {
  if (artifacts.length) {
    block(2, `the CRITIC marker(s) on this PR are artifacts — their store records prove ZERO successful judge calls (#8462): no judgment was rendered, and silence never gates. Re-run the critic at the current head: scripts/critic.mjs judge --pr ${view.number} --post --store <slug>`)
  }
  block(2, `squad slice "${squad}" is player-visible and carries no CRITIC verdict${squadVia} — run scripts/critic.mjs judge --pr ${view.number} --post first; the critic runs on every squad merge (#7781 item 7)`)
}

const newest = trusted[0]
const head = String(view.headRefOid || '').toLowerCase()
if (newest.head && head && !head.startsWith(newest.head) && !newest.head.startsWith(head)) {
  block(2, `the newest CRITIC verdict (${newest.verdict}) is at head ${newest.head} — this PR's head is ${head.slice(0, 7)}; a stale verdict never gates a merge. Re-run the critic at the current head.`)
}

if (newest.verdict === 'REJECT') {
  const rejects = trusted.filter((m) => m.verdict === 'REJECT').length
  console.error(`criticgate: CRITIC: REJECT at head ${newest.head || head.slice(0, 7)} — the merge is BLOCKED (#7781 item 7)`)
  if (rejects >= 3) console.error('criticgate: three rejects on this slice — the lane takes another slice and the PR stays open with these verdicts; nothing parks on Jon (#8522 item 3). It does not sit.')
  process.exit(1)
}

// #7995 item 5: a PASS must be store-backed — the marker names the verdict
// record's store-relative path and sha256, and the gate re-reads and
// re-hashes it. The record's verdict/head/pr must agree with the marker and
// with THIS PR: a verdict filed for another head or another PR never gates.
if (!newest.store || !/^[\w.-]+\/verdicts\/[\w.-]+\/verdict-[\w.-]+\.json$/.test(newest.store)) {
  block(2, `the newest CRITIC: PASS is not store-backed (no valid store:/sha256: lines) — a comment is not a verdict (#7995). The seat's run files the record under ${storeRoot}/<slug>/verdicts/<head>/ and posts the marker with its hash; re-run: scripts/critic.mjs judge --pr ${view.number} --post --store <slug>`)
}
let bytes
try {
  bytes = readFileSync(join(storeRoot, newest.store))
} catch (e) {
  block(2, `cannot read the store record behind the CRITIC: PASS (${join(storeRoot, newest.store)}) — refusing to merge without a verifiable verdict (#7995; #3120: silence never merges)`)
}
const hash = createHash('sha256').update(bytes).digest('hex')
if (hash !== newest.sha256) {
  block(2, `the CRITIC: PASS marker's sha256 does not match the store record — marker ${newest.sha256.slice(0, 12)}…, file ${hash.slice(0, 12)}…: the marker and the record disagree; nothing merges (#7995)`)
}
let rec
try {
  rec = JSON.parse(bytes.toString('utf8'))
} catch {
  block(2, `the store record behind the CRITIC: PASS is not JSON — refusing to merge (#7995)`)
}
if (String(rec.verdict || '').toUpperCase() !== 'PASS') {
  block(2, `the store record behind the PASS marker says ${rec.verdict || '?'} — the marker and the record disagree; nothing merges (#7995)`)
}
const recHead = String(rec.headSha || '').toLowerCase()
if (recHead && head && !head.startsWith(recHead.slice(0, 7)) && !recHead.startsWith(head.slice(0, 7))) {
  block(2, `the store record behind the PASS marker was judged at head ${recHead.slice(0, 7)}, this PR is at ${head.slice(0, 7)} — a stale verdict never gates a merge (#7995)`)
}
if (rec.pr != null && String(rec.pr) !== String(view.number)) {
  block(2, `the store record behind the PASS marker is for PR #${rec.pr}, not #${view.number} — a verdict from another PR never gates this merge (#7995)`)
}

console.log(`criticgate: PASS at head ${(newest.head || head).slice(0, 7)} — store-backed (${newest.store} re-hashed, record verified) — squad slice "${squad}" may merge`)
process.exit(0)