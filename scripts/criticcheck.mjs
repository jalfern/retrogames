// criticcheck — #7781's proof, in four legs.
//
//   A  engine logic, offline: the question text is #7554's binding recipe
//      (description first, then the verdict; sheets named by the word printed
//      on them); the camera map; verdict parsing (the LAST verdict-shaped
//      mention wins — the description comes first); the order-swap agreement
//      rule; the pass rules at low/medium/high ("can't tell" on the target is
//      not a pass; #8294: "same" on the target rejects with the reason the
//      law names, above low too); the NAMED word every verdict states; the
//      absolute-scored rule for route-changed pairs; the
//      marker line the gate reads; the #13356 squad exhibit set (the judged
//      quality set is squad-aware: a category the game cannot exhibit is
//      never asked and can never block — the #13220 fixture, fail-able both
//      ways).
//   B  the merge gate, against the REAL scripts/forge-merge.sh in a sandbox
//      (mergecheck's pattern: bare origin + plumbing clone + lane worktree +
//      a fake gh on PATH): a REJECT stops the merge, a PASS does not, a
//      missing or stale verdict never merges, a PR that changes nothing a
//      player can see skips the critic, a non-squad PR is never gated, and a
//      stranger-shaped "CRITIC: PASS" is not a verdict (trust gate). #7995
//      item 5: a PASS is only as good as the store record behind it — a bare
//      hand-written PASS comment, a tampered hash, a record for another PR or
//      verdict, a missing file: all refused.
//   C  the live replay — #7554's PINNED frames through BOTH question formats
//      (Jon's #7836 answer): the frames pin (capture sha vs the repo pin, or
//      the #7554 artifact set's own report), the in-box pixel proof deciding
//      whether 'half' stays in the bar, format (a) — #7554's exact question,
//      the original sheets, positional A/B, the same per-run orders, one
//      fresh call per verdict — and format (b), the engine's current named-
//      sheet question with the order-swap agreement. Both tallies, both
//      position biases, and the model + machine of every verdict are
//      reported; the bar is #7554's eye leg (10/12, scaled if 'half' leaves).
//      Needs the local oMLX judge (the 8-bit build — Jon's #7836 answer) and
//      the frames (/tmp/forge/squads1b); without them the leg SKIPs and the
//      offline legs still prove the machine.
//   D  #7995 + #8522 — the judge on the recorder's NATIVE layout (run-<id>-judge/ +
//      run-<id>-game/ fixture dirs — the shape that crashed it), the run/bug
//      law and #8522's relaxed bar (a run: line judges on that run; a bug PR
//      keeps the LOW bar; a slice naming no run — or a run the recording does
//      not carry — is JUDGED on the standard recorded runs at low with a
//      note: nothing is refused before a judge call anymore), the gap
//      step against the frozen sheets, the #13356 squad exhibit set end to
//      end (a fire for the REAL contra config asks the judge only camera/
//      momentum/look/effects — the mock's asked-ledger proves no question
//      ever carries skater/board/park/tricks vocabulary), and the store-backed
//      marker end to end: judge files the record, hashes it, posts the marker,
//      and the gate re-reads it. Runs through a MOCK endpoint (CRITIC_URL/KEY/MODEL)
//      — no oMLX, no game, no dev server; it needs Chrome for the sheet
//      stage (every fire composes sheets now, #8522).
//
// Prove-red (run once by hand, then restore): flip normalizeRun's NORTH arm
// in scripts/lib/critic.mjs and section A goes red on the agreement pins;
// drop the criticgate call from the sandbox's forge-merge.sh copy and section
// B's REJECT scenario merges; make applyPassRule block on a SAME target again
// and sections A/D go red on the #8522 pins; make recordingCamSplit blind to
// the run-*-game dirs (its old existsSync(dir/'frames-game') shape) and
// section D's native-layout run crashes the way #7995 item 2 describes;
// make applyPassRule/applyAbsoluteRule ignore the #13356 exhibit set (drop
// the skip) and section A's #13220-fixture PASS pin goes red (the record
// REJECTs on the four THPS categories again) while section D's contra fire
// stays green — the routing, not the rule, is what the PASS pin pins. The
// check is advisory
// (it needs the Studio's oMLX and Chrome): it rides the Studio nightly at
// most, never CI.
//npm run criticcheck
import { spawnSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  QUALITIES, RUBRIC, pairQuestion, absoluteQuestion, pairCallParts, pairCallPartsA, parseVerdict, parseVerdictA, parseScore,
  normalizeRun, runPairVerdict, applyPassRule, applyAbsoluteRule, namedVerdictWord, formatVerdict,
  sameDeclared, SIM_BOUND_QUALITIES, legContradictions, applyLegCoherence, squadExhibitKeys,
  resolveEndpoint, judgeCall, buildSheet, fmtTick, markerLine, pool,
  recordingRuns, recordingCamSplit, referenceSheets, simTracesIdentical, recordedHeadFor,
  blockingSet, readPrVerdictHistory, sheetDiffPct, stuckAssess, ledgerSheetPairs,
} from './lib/critic.mjs'
import { zeroCallRecord } from './lib/zerocall.mjs'
import { parseSliceMeta, renderSliceMeta, sliceMetaErrors } from './lib/squadplan.mjs'
import { evidenceStoreRel, fileEvidenceRecord, evidenceMarker, validateEvidenceRecord, EVIDENCE_STORE_RE } from './lib/evidence.mjs'
import { judgeCacheKey, makeJudgeCache, pruneJudgeCache, judgeCacheEnabled, JUDGE_CACHE_MAX } from './lib/judgecache.mjs'

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let pass = 0, fail = 0
const say = (s) => process.stdout.write(s + '\n')
function ok(cond, name) {
  if (cond) { pass++; say(`  ok   ${name}`) } else { fail++; say(`  FAIL ${name}`) }
}
function run(cmd, args, cwd, env) {
  // Guard (mergecheck's lesson): an undefined cwd silently runs in the HOST
  // repo — every call below passes an explicit sandbox path.
  if (!cwd) throw new Error(`run: cwd required (${cmd} ${args.join(' ')})`)
  return spawnSync(cmd, args, { cwd, env: { ...process.env, ...env }, encoding: 'utf8' })
}
const git = (args, cwd, env) => run('git', args, cwd, env)

const GITCFG = {
  GIT_AUTHOR_NAME: 'cc', GIT_AUTHOR_EMAIL: 'cc@localhost',
  GIT_COMMITTER_NAME: 'cc', GIT_COMMITTER_EMAIL: 'cc@localhost',
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
  REPO: 'fake/repo', FAKE_BRANCH: 'forge/testcritic',
}

// The fake gh for the critic-gate sandbox. pr view answers one full blob
// (labels/files/head from the fixtures + env), the way real gh's --json does;
// --jq projects it. pr merge does the server-side surgery and logs 'merge' —
// the log is the proof of whether the gate let the merge fire.
const FAKE_GH = `#!/bin/zsh
jqexpr=""
args=("$@")
for ((i=1; i<=$#args; i++)); do [[ "\${args[$i]}" == "--jq" ]] && jqexpr="\${args[$((i+1))]}"
done
emit() { if [[ -n "$jqexpr" ]]; then print -r -- "$1" | jq -r "$jqexpr"; else print -r -- "$1"; fi }
case "$1" in
  run) emit '[]' ;;
  pr)
    case "$2" in
      checks) emit '[{"name":"static","state":"SUCCESS"}]' ;;
      view)
        state=OPEN
        [[ -f "$FAKE_STATE" && "$(cat "$FAKE_STATE")" == MERGED ]] && state=MERGED
        oid=$(git -C "$FAKE_BARE" rev-parse --verify --quiet "refs/heads/$FAKE_BRANCH" 2>/dev/null)
        [[ -z "$oid" ]] && oid="$FAKE_HEAD_OID"
        emit "{\\"number\\":$FAKE_PRNUM,\\"state\\":\\"$state\\",\\"mergeable\\":true,\\"headRefName\\":\\"$FAKE_BRANCH\\",\\"headRefOid\\":\\"$oid\\",\\"labels\\":$(cat "$FAKE_LABELS"),\\"files\\":$(cat "$FAKE_FILES")}" ;;
      merge)
        [[ -n "$FAKE_LOG" ]] && print -r -- merge >> "$FAKE_LOG"
        git -C "$FAKE_SERVER" fetch -q origin
        git -C "$FAKE_SERVER" checkout -q -B main origin/main
        git -C "$FAKE_SERVER" merge -q --squash "origin/$FAKE_BRANCH"
        git -C "$FAKE_SERVER" commit -q -m "Squash commit of $FAKE_BRANCH"
        git -C "$FAKE_SERVER" push -q origin main
        print -r -- MERGED > "$FAKE_STATE"
        exit 0 ;;
      comment)
        cbody=$(cat)
        [[ -n "$FAKE_POSTED" ]] && printf '%s\\n@@@COMMENT@@@\\n' "$cbody" >> "$FAKE_POSTED"
        exit 0 ;;
      *) echo "fake gh: unhandled pr sub $2" >&2; exit 1 ;;
    esac ;;
  api)
    case "$2" in
      graphql) emit "$(cat "$FAKE_GRAPHQL")" ;;
      *comments*) emit "$(cat "$FAKE_COMMENTS")" ;;
      *issues/*) emit "$(cat "$FAKE_ISSUE")" ;;
      *check-runs*) emit '{"check_runs":[{"name":"static","status":"completed","conclusion":"success"}]}' ;;
      *) emit '{}' ;;
    esac ;;
  *) echo "fake gh: unhandled: $*" >&2; exit 1 ;;
esac
`

function buildSandbox(tag, { labels, files, comments, graphql, issue }) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `criticcheck-${tag}-`)))
  const env = { ...GITCFG, HOME: root }
  const origin = path.join(root, 'origin.git')
  fs.mkdirSync(origin)
  if (git(['init', '-q', '--bare', '-b', 'main', origin], root, env).status !== 0) throw new Error('bare init failed')
  const plumb = path.join(root, 'plumb')
  if (git(['clone', '-q', origin, 'plumb'], root, env).status !== 0) throw new Error('clone failed')
  fs.writeFileSync(path.join(plumb, 'README.md'), '# mini arcade\n')
  fs.mkdirSync(path.join(plumb, 'scripts', 'lib'), { recursive: true })
  for (const f of ['scripts/main-ok.sh', 'scripts/forge-merge.sh', 'scripts/lib/mergeclean.mjs', 'scripts/lib/plumbguard.mjs', 'scripts/lib/criticgate.mjs', 'scripts/lib/zerocall.mjs', 'scripts/lib/evidence.mjs', 'scripts/lib/squadplan.mjs', 'scripts/lib/unpushed.mjs']) {
    fs.copyFileSync(path.join(SRC, f), path.join(plumb, f))
  }
  git(['add', '-A'], plumb, env); git(['commit', '-qm', 'seed'], plumb, env)
  git(['push', '-q', 'origin', 'main'], plumb, env)
  fs.mkdirSync(path.join(plumb, 'src', 'games', 'GrindCity'), { recursive: true })
  fs.writeFileSync(path.join(plumb, 'src', 'games', 'GrindCity', 'index.jsx'), 'export default function GrindCity() { return null } // the slice\n')
  git(['checkout', '-q', '-b', 'forge/testcritic'], plumb, env)
  git(['add', '-A'], plumb, env); git(['commit', '-qm', 'the squad slice'], plumb, env)
  git(['push', '-q', '-u', 'origin', 'forge/testcritic'], plumb, env)
  git(['checkout', '-q', '--detach', 'origin/main'], plumb, env) // plumbing detached (the law)
  const lane = path.join(root, 'lane')
  if (git(['worktree', 'add', '-q', lane, 'forge/testcritic'], plumb, env).status !== 0) throw new Error('lane worktree failed')
  fs.mkdirSync(path.join(root, 'bin'))
  fs.writeFileSync(path.join(root, 'bin', 'gh'), FAKE_GH)
  fs.chmodSync(path.join(root, 'bin', 'gh'), 0o755)
  if (git(['clone', '-q', origin, 'server'], root, env).status !== 0) throw new Error('server clone failed')
  const headOid = git(['rev-parse', 'forge/testcritic'], plumb, env).stdout.trim()
  env.FAKE_BARE = origin
  env.FAKE_SERVER = path.join(root, 'server')
  env.FAKE_HEAD_OID = headOid
  env.FAKE_STATE = path.join(root, 'state.txt')
  env.FAKE_LOG = path.join(root, 'ghlog.txt')
  env.FAKE_PRNUM = '4242'
  env.FAKE_LABELS = path.join(root, 'labels.json'); fs.writeFileSync(env.FAKE_LABELS, JSON.stringify(labels))
  env.FAKE_FILES = path.join(root, 'files.json'); fs.writeFileSync(env.FAKE_FILES, JSON.stringify(files))
  env.FAKE_COMMENTS = path.join(root, 'comments.json'); fs.writeFileSync(env.FAKE_COMMENTS, JSON.stringify(comments))
  // #8459: the writer's posted markers land here (fake gh's comment case);
  // the closing-issue fixtures feed the gate's/judge's meta read. Unset
  // FAKE_GRAPHQL/FAKE_ISSUE answer empty — the gate fails closed to today's
  // logic, which is what every scenario above relies on.
  env.FAKE_POSTED = path.join(root, 'posted.txt')
  if (graphql) { env.FAKE_GRAPHQL = path.join(root, 'graphql.json'); fs.writeFileSync(env.FAKE_GRAPHQL, graphql) }
  if (issue) { env.FAKE_ISSUE = path.join(root, 'issue.json'); fs.writeFileSync(env.FAKE_ISSUE, issue) }
  env.PATH = `${path.join(root, 'bin')}:${process.env.PATH}`
  return { root, env, origin, plumb, lane, headOid }
}

const SQUAD_LABELS = [{ name: 'squad:grind-city' }]
const VISIBLE_FILES = [{ path: 'src/games/GrindCity/index.jsx' }, { path: 'scripts/grindcheck.mjs' }]
const INVISIBLE_FILES = [{ path: 'scripts/grindbaseline.mjs' }, { path: 'docs/forge/critic-brief.md' }]
// The fixture's timestamps use the REAL API's snake_case created_at — the
// gate's jq projection aliases .created_at to createdAt, so a camelCase
// fixture arrives as null and every ordering comparison ties on "null"
// (the #7968 shape, in the sandbox).
const comment = (body, who = 'OWNER', at = '2026-12-15T18:00:00Z') => ([{ body, created_at: at, author_association: who, user: { login: 'jalfern' } }])

// #7995 item 5: a PASS marker is only as good as the store record behind it.
// The fixture writes the record under the sandbox HOME's store root
// (buildSandbox sets HOME=root, so the gate's default ~/Dev/forge-squads
// resolves inside the sandbox), hashes it, and returns the marker the seat
// would post. The opts exist to break it on purpose: tamperSha (a hash that
// matches nothing), absent (a record that was never filed), verdict vs
// markerVerdict (a record that disagrees with its marker), pr (a record
// filed for another PR).
function storeBacked(s, opts = {}) {
  const { verdict = 'PASS', markerVerdict = verdict, head = null, pr = 4242, slug = 'grind-city', file = 'verdict-fixture.json', tamperSha = null, absent = false } = opts
  const h = head || s.headOid
  const dir = path.join(s.root, 'Dev', 'forge-squads', slug, 'verdicts', h)
  fs.mkdirSync(dir, { recursive: true })
  if (!absent) {
    const rec = { stamp: 'fixture', verdict, headSha: h, pr, body: 'fixture record' }
    fs.writeFileSync(path.join(dir, file), JSON.stringify(rec, null, 2))
  }
  const sha = tamperSha || (absent ? 'a'.repeat(64) : createHash('sha256').update(fs.readFileSync(path.join(dir, file))).digest('hex'))
  return `CRITIC: ${markerVerdict} (head ${h.slice(0, 7)})\nhead: ${h}\nstore: ${slug}/verdicts/${h}/${file}\nsha256: ${sha}`
}

// #8342/#8459: the automated-evidence class fixtures. The slice meta names the
// class + the check; closingIssue/issueBody feed the GraphQL closing-issue read
// the gate (and the judge) use; evidenceBacked files the record the writer
// would file and answers the marker pointing at it. The opts exist to break it
// on purpose — the storeBacked shape, one directory over.
const AUTO_META = (check = 'fixturecheck') =>
  `Squad slice — the phone teaches\n\n<!-- squad-slice\nlane: mini\nquality: feedback effects\narea: phone controls\nrun: flip\nevidence: automated\ncheck: ${check}\n-->`
// #8522 item 4: the measured-evidence class — a slice whose change is a
// measured number passes on the posted before/after numbers from its pinned
// check. Same machinery as the automated class, one word over.
const MEASURED_META = (check = 'grindstagesc') =>
  `Squad slice — the roster grows\n\n<!-- squad-slice\nlane: c\nquality: breadth\narea: stage-select\nrun: flat\nevidence: measured\ncheck: ${check}\n-->`
const VISUAL_META = `Squad slice — the plaza\n\n<!-- squad-slice\nlane: c\nquality: park\narea: plaza\nrun: flat\n-->`
const closingIssue = (n) => JSON.stringify({ data: { repository: { pullRequest: { closingIssuesReferences: { nodes: [{ number: n }] } } } } })
// #9149: a closing-issue fixture that also carries LABELS — the shape the gate
// reads for the issue-side squad signal (the claim/director puts squad:<game>
// on the issue; the PR itself can carry no label at all, the #9147 shape).
const closingIssueLabeled = (n, labelNames) => JSON.stringify({ data: { repository: { pullRequest: { closingIssuesReferences: { nodes: [{ number: n, labels: { nodes: labelNames.map((name) => ({ name })) } }] } } } } })
const issueBody = (n, body) => JSON.stringify({ number: n, body })

function evidenceBacked(s, opts = {}) {
  const { check = 'fixturecheck', head = null, pr = 4242, slug = 'grind-city', file = 'evidence-fixture.json', tamperSha = null, verdict = 'PASS', exit = 0, absent = false, evidence = 'automated' } = opts
  const h = head || s.headOid
  const dir = path.join(s.root, 'Dev', 'forge-squads', slug, 'evidence', h)
  fs.mkdirSync(dir, { recursive: true })
  if (!absent) {
    const rec = { kind: 'evidence', evidence, check, pr, headSha: h, verdict, exit, stamp: '2026-12-17T23:00:00.000Z', durationMs: 123, outputSha256: 'a'.repeat(64), outputTail: 'fixture output' }
    fs.writeFileSync(path.join(dir, file), JSON.stringify(rec, null, 2))
  }
  const sha = tamperSha || (absent ? 'a'.repeat(64) : createHash('sha256').update(fs.readFileSync(path.join(dir, file))).digest('hex'))
  return `EVIDENCE: ${evidence} (head ${h.slice(0, 7)})\ncheck: ${check}\nhead: ${h}\nstore: ${slug}/evidence/${h}/${file}\nsha256: ${sha}`
}

// ------------------------------------------------------------ section A

function sectionA() {
  say('A — engine logic (offline): the #7554 recipe, the pass rules, the marker')
  // The question is the issue's, verbatim in its moving parts.
  const q = pairQuestion('skater animation')
  ok(q.includes('On skater animation, describe what differs.') && q.includes('Then answer: NORTH better, SOUTH better, or SAME.'), 'the pair question asks description first, then NORTH/SOUTH/SAME (#7554: never a letter first)')
  ok(!/[A-Z]\s+or\s+[A-Z]/.test(q.replace('NORTH better, SOUTH better, or SAME', '')), 'no letter-first framing anywhere in the question')
  // The call shape: two self-naming sheets and the question — no text anchor
  // (the first replay's "Sheet NORTH:" anchors primed the last-mentioned
  // option word: 9/12 with them, frozen 0/3; without, the same pairs read 3/3).
  {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-parts-'))
    const px = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
    fs.writeFileSync(path.join(tmp, 'n.png'), px)
    fs.writeFileSync(path.join(tmp, 's.png'), px)
    const parts = pairCallParts({ nPath: path.join(tmp, 'n.png'), sPath: path.join(tmp, 's.png'), quality: 'skater animation' })
    ok(parts.length === 3 && parts[0].type === 'image_url' && parts[1].type === 'image_url' && parts[2].type === 'text' && parts[2].text.includes('NORTH better, SOUTH better, or SAME'), 'the pair call is two self-naming sheets + the question — no anchor text before the images (#7554: named by the word printed on the sheet)')
    fs.rmSync(tmp, { recursive: true, force: true })
  }
  // Camera map (#7781 item 2).
  const camOf = (name) => QUALITIES.find((x) => x.name === name)?.camera
  ok(['skater animation', 'board', 'tricks and combos', 'feedback effects'].every((n) => camOf(n) === 'judging'), 'judging camera: animation, board, tricks, effects')
  ok(['camera', 'park', 'look', 'speed and momentum'].every((n) => camOf(n) === 'game'), 'game camera: camera, park, look, momentum')
  ok(QUALITIES.length === 8 && QUALITIES.every((x) => RUBRIC[x.name]), 'eight qualities, each with its rubric line')
  // Verdict parsing: the description comes first, so the LAST mention wins.
  ok(parseVerdict('The poses flow into each other. NORTH better') === 'NORTH', 'parse: plain NORTH better')
  ok(parseVerdict('SOUTH shows stiffer poses — SOUTH better.') === 'SOUTH', 'parse: punctuation stripped, SOUTH better')
  ok(parseVerdict('Both clips read the same. SAME') === 'SAME', 'parse: SAME')
  ok(parseVerdict('NORTH has a floating board; SOUTH lands cleanly. SOUTH better') === 'SOUTH', 'parse: a NORTH mention inside the description does not win — the last mention is the verdict (#7554\'s letter-label miss)')
  ok(parseVerdict('At first NORTH better looks right, but the landings give it away: SOUTH better') === 'SOUTH', 'parse: two verdict-shaped mentions — the LAST is the answer (first-wins would name the discarded one)')
  ok(parseVerdict('I cannot tell from the frames') === null, 'parse: no verdict shape -> null (can\'t tell, never a guess)')
  ok(parseScore('The board reads clearly. SCORE: 4') === 4, 'parse: SCORE: N for the absolute leg')
  ok(parseScore('SCORE: 9') === null, 'parse: an out-of-range score is not a score')
  // The agreement rule: two swapped runs, normalized to the physical side.
  const r0 = { answer: 'NORTH', order: ['before', 'after'] }
  const r1 = { answer: 'SOUTH', order: ['after', 'before'] }
  ok(runPairVerdict([r0, r1]).side === 'before', 'agreement: swapped runs naming the same physical side count (before)')
  ok(runPairVerdict([r0, { answer: 'NORTH', order: r1.order }]).side === 'cant', 'disagreement after the swap is "can\'t tell", never a coin flip')
  ok(runPairVerdict([{ answer: 'SAME', order: r0.order }, { answer: 'SAME', order: r1.order }]).side === 'same', 'agreement: SAME both runs')
  ok(runPairVerdict([r0, { answer: null, order: r1.order }]).side === 'cant', 'an unparseable run is "can\'t tell"')
  // #9707: agreement generalizes from "both of two" to "most of N" — a verdict
  // counts only on a STRICT MAJORITY of the swapped runs naming the same
  // physical side; no strict majority is "can't tell". At temp 0 the blocking
  // letter on unchanged evidence is a coin flip, and two-run unanimity let
  // aligned confabulation REJECT — #9598's stuck fire blocked `effects`
  // because both swapped runs happened to name the same fabricated side while
  // the judge described the camera under it.
  const mB0 = { answer: 'NORTH', order: ['before', 'after'] } // -> before
  const mB1 = { answer: 'SOUTH', order: ['after', 'before'] } // -> before
  const mA = { answer: 'SOUTH', order: ['before', 'after'] }  // -> after
  const mS = { answer: 'SAME', order: ['after', 'before'] }   // -> same
  ok(runPairVerdict([mB0, mB1, mA, mS]).side === 'cant', '#9707: a 2-2 split across four swapped runs is "can\'t tell" — never a coin-flip REJECT')
  ok(runPairVerdict([mB0, mB1, mB1, mA]).side === 'before', '#9707: 3 of 4 naming the same physical side count (before) — a majority, not unanimity')
  ok(runPairVerdict([mB0, mB1, mS, mB1]).side === 'before', '#9707: 3 before + 1 same still counts — the majority is across ALL runs and SAME never vetoes it')
  ok(runPairVerdict([mB0, mB1, { answer: null, order: ['before', 'after'] }, { answer: null, order: ['after', 'before'] }]).side === 'cant', '#9707: unparseable runs vote cant — 2 before + 2 cant is no strict majority')
  ok(runPairVerdict([mB0, mB1, { answer: null, order: ['before', 'after'] }, mB1]).side === 'before', '#9707: 3 of 4 with one unparseable still counts — a cant vote does not veto a majority')
  ok(runPairVerdict([mB0, mB1, mB1, mB0], { simIdentical: true, qualityKey: 'effects' }).side === 'same', '#9707+#8828: a majority winner on a sim-bound quality reads same under byte-identical sims')
  ok(runPairVerdict([mB0, mB1, mA, mS], { simIdentical: true, qualityKey: 'effects' }).side === 'cant', '#9707+#8828: no strict majority -> cant; the sim override needs a winner to downgrade')
  const dId = (answer, order) => ({ answer, order, text: 'Both clips are identical.' })
  ok(runPairVerdict([dId('NORTH', ['before', 'after']), dId('SOUTH', ['after', 'before']), dId('NORTH', ['before', 'after']), dId('SOUTH', ['before', 'after'])]).side === 'same', '#9707+#8828: 3 letters name before while every text declares identity -> reads same (incoherent), not a REJECT')
  ok(normalizeRun('SOUTH', ['after', 'before']) === 'before', 'normalize: SOUTH in a swapped run is the before recording')
  // #8828: an identical-pixel / byte-identical-sim pair must not REJECT via
  // incoherent judge verdicts. The 116dbac fixture: effects' two runs name
  // `before` (NORTH in run 0, SOUTH in run 1 — swapped orders) while the sim
  // traces are byte-identical and the texts confabulate DIFFERENT differences
  // (shadows vs confetti) — neither ever says "identical".
  ok(SIM_BOUND_QUALITIES.join(',') === 'effects,momentum', '#8828: the sim-bound qualities are effects and momentum')
  const fx0 = { answer: 'NORTH', order: ['before', 'after'], text: 'The shadow under the board is a cool, dark blue-grey. NORTH better' }
  const fx1 = { answer: 'SOUTH', order: ['after', 'before'], text: 'The confetti or paper particles are bright, saturated orange. SOUTH better' }
  ok(runPairVerdict([fx0, fx1]).side === 'before', '#8828 baseline: the 116dbac effects runs agree on `before` — this is what REJECTED a byte-identical sim')
  ok(!sameDeclared(fx0.text) && !sameDeclared(fx1.text), '#8828: confabulated differences never say "identical" — the text guard alone would have missed 116dbac')
  const fxSim = runPairVerdict([fx0, fx1], { simIdentical: true, qualityKey: 'effects' })
  ok(fxSim.side === 'same' && /byte-identical/.test(fxSim.note || ''), '#8828: byte-identical sim + sim-bound quality -> reads same with a note, never before')
  ok(runPairVerdict([fx0, fx1], { simIdentical: true, qualityKey: 'momentum' }).side === 'same', '#8828: momentum is sim-bound too — the override covers both qualities')
  ok(runPairVerdict([fx0, fx1], { simIdentical: true, qualityKey: 'look' }).side === 'before', '#8828: sheet-bound quality still judges on its sheets — sim identity does not override it')
  // #10593: evidence-level identity extends the correction to EVERY quality.
  // The 6a936b5 shape: a sheet-bound quality (camera) whose pair sheets are
  // byte-identical across the sides, the letters name a side and the texts
  // confabulate differences — a directional name cannot differ from same on
  // evidence with zero pixel difference. The trace override (#8828) could not
  // catch it: camera is not sim-bound.
  const evCam = { evidenceIdentical: true, qualityKey: 'camera' }
  ok(runPairVerdict([fx0, fx1], evCam).side === 'same', '#10593: byte-identical pair evidence + a directional name on a sheet-bound quality -> reads same (the 6a936b5 REJECT shape)')
  ok(/pair evidence identical/.test(runPairVerdict([fx0, fx1], evCam).note || ''), '#10593: the evidence downgrade carries a note')
  ok(runPairVerdict([fx0, fx1], { evidenceIdentical: false, qualityKey: 'camera' }).side === 'before', '#10593 fail-able: differing evidence keeps the directional verdict — the correction can fail')
  ok(runPairVerdict([fx0, fx1], { qualityKey: 'camera' }).side === 'before', '#10593: no evidence flag -> the old path, unchanged (fail-open by construction)')
  ok(runPairVerdict([mB0, mB1, mB1, mA], { evidenceIdentical: true }).side === 'same', '#10593: the override is quality-blind — no qualityKey or simIdentical needed')
  ok(runPairVerdict([mB0, mB1, mA, mS], { evidenceIdentical: true }).side === 'cant', '#10593: no strict majority -> cant; the evidence override needs a winner to downgrade (as #8828)')
  ok(runPairVerdict([mB0, mB1], { evidenceIdentical: true, simIdentical: true, qualityKey: 'effects' }).side === 'same', '#10593+#8828: both overrides agree on same — the evidence path does not disturb the trace path')
  // The fail-able end-to-end proof for #10593: the 6a936b5 pair leg — camera's
  // two runs name `before` on byte-identical sheets (zero pixel difference).
  // Old verdict: REJECT (camera went DOWN). Fixed verdict: PASS.
  const camRuns10593 = [['NORTH', ['before', 'after']], ['SOUTH', ['after', 'before']]] // both runs -> before
  const camFix10593 = (evidenceFix) => Object.fromEntries(QUALITIES.map((q) => {
    const rs = (q.key === 'camera' ? camRuns10593 : [['SAME', ['before', 'after']], ['SAME', ['after', 'before']]]).map(([answer, order]) => ({ answer, order }))
    const v = runPairVerdict(rs, q.key === 'camera' ? { evidenceIdentical: evidenceFix, qualityKey: 'camera' } : {})
    return [q.key, { side: v.side }]
  }))
  ok(!applyPassRule({ pairVerdicts: camFix10593(false), target: 'camera', strictness: 'low' }).pass, '#10593 fail-able: the 6a936b5 fixture as judged REJECTs (camera before) — the proof can fail')
  ok(applyPassRule({ pairVerdicts: camFix10593(true), target: 'camera', strictness: 'low' }).pass, '#10593: byte-identical evidence reads camera same -> nothing went down -> PASS')
  // The text-coherence guard: letters name a side while the texts declare identity.
  ok(sameDeclared('Both clips are identical — same layout, same palette.'), 'sameDeclared: "both clips are identical"')
  ok(sameDeclared('The two runs show no difference at all.'), 'sameDeclared: "runs show no difference"')
  ok(!sameDeclared('The clips are not identical.'), 'sameDeclared: negated — "not identical" is not a declaration')
  ok(!sameDeclared('The clips are never the same.'), 'sameDeclared: negated — "never the same" is not a declaration')
  ok(!sameDeclared(''), 'sameDeclared: empty text never declares')
  const tg = runPairVerdict([
    { answer: 'NORTH', order: ['before', 'after'], text: 'Both clips are identical. NORTH better' },
    { answer: 'SOUTH', order: ['after', 'before'], text: 'The runs show no difference. SOUTH better' },
  ])
  ok(tg.side === 'same' && /incoherent/.test(tg.note || ''), '#8828: agreeing side letters + both texts declaring identity -> reads same with a note')
  // simTracesIdentical: byte comparison of trace.json per (run, cam).
  const simRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-sim-'))
  const mkTrace = (side, trace) => {
    const d = path.join(simRoot, side, 'run-flat-game')
    fs.mkdirSync(d, { recursive: true })
    fs.writeFileSync(path.join(d, 'trace.json'), trace)
  }
  mkTrace('before', '{"run":"flat","cam":"game","seed":1}')
  mkTrace('after', '{"run":"flat","cam":"game","seed":1}')
  ok(simTracesIdentical(path.join(simRoot, 'before'), path.join(simRoot, 'after')).identical, 'simTracesIdentical: identical trace.json bytes -> identical')
  fs.writeFileSync(path.join(simRoot, 'after', 'run-flat-game', 'trace.json'), '{"run":"flat","cam":"game","seed":2}')
  ok(!simTracesIdentical(path.join(simRoot, 'before'), path.join(simRoot, 'after')).identical, 'simTracesIdentical: a differing trace -> not identical')
  fs.rmSync(path.join(simRoot, 'after', 'run-flat-game', 'trace.json'))
  const skip = simTracesIdentical(path.join(simRoot, 'before'), path.join(simRoot, 'after'))
  ok(!skip.identical && skip.compared === 0, 'simTracesIdentical: no trace on one side -> honest skip (compared 0), never assumed identical')
  fs.rmSync(simRoot, { recursive: true, force: true })
  // The fail-able end-to-end proof: the real 116dbac pair leg, fixed. Every
  // quality's runs from the fixture; effects gains the sim-identity override.
  // Old verdict: REJECT (effects before). Fixed verdict: PASS.
  const fixtureRuns = {
    animation: [['SOUTH', ['before', 'after']], ['SOUTH', ['after', 'before']]],
    board: [['SOUTH', ['before', 'after']], ['SOUTH', ['after', 'before']]],
    camera: [['SOUTH', ['before', 'after']], ['SAME', ['after', 'before']]],
    park: [['SOUTH', ['before', 'after']], ['SOUTH', ['after', 'before']]],
    momentum: [['SAME', ['before', 'after']], ['SAME', ['after', 'before']]],
    tricks: [['SAME', ['before', 'after']], ['SAME', ['after', 'before']]],
    look: [['SOUTH', ['before', 'after']], ['SOUTH', ['after', 'before']]],
    effects: [['NORTH', ['before', 'after']], ['SOUTH', ['after', 'before']]],
  }
  const fixtureVerdicts = (simFix) => Object.fromEntries(QUALITIES.map((q) => {
    const rs = fixtureRuns[q.key].map(([answer, order]) => ({ answer, order }))
    const v = runPairVerdict(rs, simFix && q.key === 'effects' ? { simIdentical: true, qualityKey: 'effects' } : {})
    return [q.key, { side: v.side }]
  }))
  ok(!applyPassRule({ pairVerdicts: fixtureVerdicts(false), target: 'look', strictness: 'low' }).pass, '#8828 fail-able: the 116dbac fixture as judged REJECTs (effects before) — the proof can fail')
  ok(applyPassRule({ pairVerdicts: fixtureVerdicts(true), target: 'look', strictness: 'low' }).pass, '#8828: the identical-pixel pair no longer REJECTs — effects reads same, nothing went down -> PASS')
  // #11246: cross-leg coherence — a blocking pair read the SAME fire's absolute
  // leg directly contradicts is unproven, not worse (#8522 blocks only on
  // proven-worse). The fixture IS the real #11769 record: all four swapped
  // board runs answered BEFORE on camera-angle reasoning while the same
  // verdict's absolute leg scored board 1->5. Filed verdict: REJECT. Fixed
  // verdict: PASS — the coherence downgrade reads board same.
  const rec11246 = {
    pair: {
      animation: { side: 'cant' }, board: { side: 'before' }, camera: { side: 'after' },
      park: { side: 'after' }, momentum: { side: 'cant' }, tricks: { side: 'same' },
      look: { side: 'after' }, effects: { side: 'cant' },
    },
    abs: {
      before: { animation: 2, board: 1, camera: 5, park: 2, momentum: 1, tricks: 1, look: 2, effects: 1 },
      after: { animation: 4, board: 5, camera: 5, park: 2, momentum: 5, tricks: 2, look: 5, effects: 1 },
    },
  }
  ok(legContradictions(rec11246.pair, rec11246.abs).board, '#11246: pair before + absolute 1->5 contradicts — the block is unproven')
  ok(/1->5/.test(legContradictions(rec11246.pair, rec11246.abs).board), '#11246: the contradiction note carries the scores')
  ok(!legContradictions({ board: { side: 'before' } }, { before: { board: 5 }, after: { board: 1 } }).board, '#11246: pair before + absolute 5->1 agree — the block stands')
  ok(legContradictions({ board: { side: 'before' } }, { before: { board: 3 }, after: { board: 3 } }).board, '#12330: pair before + absolute 3->3 (equal) contradict — the absolute leg saw no change, so "worse" is unproven and the block downgrades (#8522)')
  ok(!legContradictions({ board: { side: 'before' } }, { before: {}, after: {} }).board, '#11246: missing absolute scores — honest skip, the block stands')
  ok(!legContradictions({ board: { side: 'after' } }, rec11246.abs).board, '#11246: pair "after" never blocks — nothing to contradict')
  ok(!legContradictions({ board: { side: 'cant' } }, rec11246.abs).board, '#11246: pair "cant" never blocks — nothing to contradict')
  const dg11246 = structuredClone(rec11246.pair)
  const downgraded = applyLegCoherence(dg11246, rec11246.abs)
  ok(downgraded.length === 1 && downgraded[0] === 'board', '#11246: applyLegCoherence downgrades exactly the contradicted block')
  ok(dg11246.board.side === 'same' && dg11246.board.rawSide === 'before' && /contradict/.test(dg11246.board.note), '#11246: the downgraded read keeps the raw pair read and the story on the record')
  ok(dg11246.camera.side === 'after' && dg11246.tricks.side === 'same', '#11246: non-blocking reads are untouched')
  ok(blockingSet(dg11246).length === 0, '#11246: the ledger\'s blocking signature reads the filed conclusion — the downgraded record blocks nothing')
  ok(!applyPassRule({ pairVerdicts: structuredClone(rec11246.pair), target: 'tricks and combos', strictness: 'low' }).pass, '#11769 fail-able: the record as filed REJECTs (board before) — the fixture is the real verdict')
  ok(applyPassRule({ pairVerdicts: dg11246, target: 'tricks and combos', strictness: 'low' }).pass, '#11769: the coherence downgrade reads board same — nothing went down -> PASS (a re-fire on the cached answers unblocks the slice)')
  const fv11246 = formatVerdict({ verdict: 'PASS', pairVerdicts: dg11246, absScores: rec11246.abs, target: 'tricks and combos', strictness: 'low', routeChanged: false, gaps: null, meta: null, targetCant: false, lowWhy: '', run: 'viaduct', barNote: '' })
  ok(/board: same \(1->5\)/.test(fv11246) && /contradict/.test(fv11246), '#11769: formatVerdict shows the contradiction on the face of the verdict')
  ok(namedVerdictWord({ pairVerdicts: dg11246, absScores: rec11246.abs, target: 'board', routeChanged: false }) === 'SAME', '#11769: the downgraded quality\'s word reads SAME — the contradiction is not a WORSE')
  // #12330: the efd9108 instance end to end — a hue-only diff REJECTed on
  // effects with the absolute leg at 1->1 (equal) against a pair BEFORE. The
  // equal score now downgrades the unproven block: the merge unblocks.
  const eq12330 = { effects: { side: 'before' } }
  const eqDown12330 = applyLegCoherence(eq12330, { before: { effects: 1 }, after: { effects: 1 } })
  ok(eqDown12330.length === 1 && eqDown12330[0] === 'effects', '#12330: applyLegCoherence downgrades the equal-score (1->1) block — the efd9108 instance')
  ok(eq12330.effects.side === 'same' && eq12330.effects.rawSide === 'before' && /contradict/.test(eq12330.effects.note), '#12330: the equal-score demotion keeps the raw pair read and the story on the record')
  ok(applyPassRule({ pairVerdicts: eq12330, target: 'feedback effects', strictness: 'low' }).pass, '#12330: the demoted equal-score record PASSes — an unproven block no longer holds the merge')
  // the legs agreeing WORSE is never downgraded — the conservative read stands
  ok(!legContradictions({ effects: { side: 'before' } }, { before: { effects: 5 }, after: { effects: 2 } }).effects, '#12330: pair before + absolute 5->2 (same direction WORSE) — the legs agree, the block stands')
  // #13356: the squad exhibit set — the judged quality set is squad-aware. The
  // engine's eight are the brief's GRIND CITY rubric; a squad whose game cannot
  // exhibit a category is never asked on it, and a category the recording
  // cannot show can never block. The pair fixture IS the #13220 shape: the THPS
  // categories (animation, board, park, tricks) all read BEFORE on a
  // run-and-gun slice whose NAMED quality (look) passed — category noise that
  // REJECTed a draw-only slice. With the squad's exhibit set: PASS. Without it
  // (the pre-fix read): REJECT — the proof can fail.
  const contraExhibit = ['camera', 'momentum', 'look', 'effects']
  const rec13220 = {
    animation: { side: 'before' }, board: { side: 'before' }, camera: { side: 'same' },
    park: { side: 'before' }, momentum: { side: 'same' }, tricks: { side: 'before' },
    look: { side: 'same' }, effects: { side: 'same' },
  }
  ok(!applyPassRule({ pairVerdicts: rec13220, target: 'look', strictness: 'low' }).pass, '#13356 fail-able: the #13220 record as judged (no exhibit set) REJECTs on the four THPS categories — the proof can fail')
  const r13220 = applyPassRule({ pairVerdicts: rec13220, target: 'look', strictness: 'low', exhibited: contraExhibit })
  ok(r13220.pass && r13220.reasons.length === 0, '#13356: the same record with contra\'s exhibit set PASSes — animation/board/park/tricks cannot exhibit, cannot block')
  ok(!applyPassRule({ pairVerdicts: { ...rec13220, look: { side: 'before' } }, target: 'look', strictness: 'low', exhibited: contraExhibit }).pass, '#13356: an EXHIBITED quality that really went worse still blocks — the gate is not opened')
  const ar13220 = { before: { animation: 2, board: 5, park: 3, look: 4, camera: 4, momentum: 3, tricks: 2, effects: 3 }, after: { animation: 1, board: 1, park: 1, look: 5, camera: 4, momentum: 3, tricks: 1, effects: 3 } }
  ok(!applyAbsoluteRule({ absScores: ar13220, target: 'look' }).pass, '#13356 fail-able: the absolute leg on the #13220 scores REJECTs without the set — the proof can fail')
  ok(applyAbsoluteRule({ absScores: ar13220, target: 'look', exhibited: contraExhibit }).pass, '#13356: with the set the dropped THPS scores never block — look went UP')
  // The routing reads the squad config: a fixture dir for the semantics, the
  // REAL contra.json for the shipped pin.
  const exDir = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-exhibit-'))
  const exOpts = { squadsDir: exDir }
  const writeSquad = (name, obj) => fs.writeFileSync(path.join(exDir, `${name}.json`), JSON.stringify(obj))
  ok(squadExhibitKeys('nope-squad', exOpts) === null, '#13356: no config file = the standard eight (null, fail-closed)')
  ok(squadExhibitKeys('', exOpts) === null, '#13356: no slug = no routing (null)')
  writeSquad('plain', { game: 'plain', lanes: ['c'] })
  ok(squadExhibitKeys('plain', exOpts) === null, '#13356: a config without "qualities" = the standard eight judge')
  writeSquad('exh', { game: 'exh', lanes: ['c'], qualities: ['camera', 'look'] })
  ok(squadExhibitKeys('exh', exOpts).join() === 'camera,look', '#13356: the config\'s set resolves to keys')
  writeSquad('names', { game: 'names', lanes: ['c'], qualities: ['look', 'speed and momentum'] })
  ok(squadExhibitKeys('names', exOpts).join() === 'look,momentum', '#13356: quality NAMES resolve to keys (the verdict format uses both)')
  writeSquad('badkey', { game: 'badkey', lanes: ['c'], qualities: ['animaton'] })
  let exThrow = ''
  try { squadExhibitKeys('badkey', exOpts) } catch (e) { exThrow = e.message }
  ok(/not one of the eight/.test(exThrow), '#13356: an unknown quality key throws — an ambiguous set never guesses')
  writeSquad('empty', { game: 'empty', lanes: ['c'], qualities: [] })
  exThrow = ''
  try { squadExhibitKeys('empty', exOpts) } catch (e) { exThrow = e.message }
  ok(/non-empty/.test(exThrow), '#13356: an empty set throws (it would judge nothing)')
  fs.writeFileSync(path.join(exDir, 'broken.json'), '{oops')
  exThrow = ''
  try { squadExhibitKeys('broken', exOpts) } catch (e) { exThrow = e.message }
  ok(/not valid JSON/.test(exThrow), '#13356: malformed JSON throws — the fire fails loudly, nothing is posted/stored/merged')
  fs.rmSync(exDir, { recursive: true, force: true })
  const realContra = squadExhibitKeys('contra')
  ok(realContra && realContra.join() === 'camera,momentum,look,effects', `#13356: the REAL contra.json names its exhibit set (${(realContra || []).join(',')}) — the fix's data half ships with the engine`)
  const fv13356 = formatVerdict({ verdict: 'PASS', pairVerdicts: rec13220, absScores: { before: {}, after: {} }, target: 'skater animation', strictness: 'low', routeChanged: false, gaps: null, meta: null, targetCant: true, lowWhy: '', run: '', exhibit: contraExhibit })
  ok(/SQUAD EXHIBIT SET \(#13356\): judged camera, momentum, look, effects/.test(fv13356) && /never asked: animation \(skater animation\)/.test(fv13356), '#13356: the verdict states the routing on its face — what was judged, what was never asked')
  ok(/the named quality "skater animation" is outside the squad's exhibit set/.test(fv13356), '#13356: a target outside the set says so and passes with the note (#8522)')
  // Pass rules (#8522, Jon 2026-12-17 — "that rule is clearly too strict.
  // Relax it."): the critic advises more than it blocks. It blocks ONLY when
  // a quality got WORSE (side 'before'); BETTER, SAME and "can't tell" pass
  // with the note attached. The strictness dial no longer changes the
  // decision — it rides the record and the verdict for the trend.
  const pair = (over = {}) => ({ ...Object.fromEntries(QUALITIES.map((x) => [x.key, { side: 'same' }])), ...over })
  ok(applyPassRule({ pairVerdicts: pair({ animation: { side: 'after' } }), target: 'skater animation', strictness: 'medium' }).pass, 'medium: target up, none down -> PASS')
  const cantTarget = applyPassRule({ pairVerdicts: pair({ animation: { side: 'cant' } }), target: 'skater animation', strictness: 'medium' })
  ok(cantTarget.pass && cantTarget.reasons.length === 0, 'medium: "can\'t tell" on the target PASSES — it used to go to Jon; #8522 lets it pass with the note')
  ok(!applyPassRule({ pairVerdicts: pair({ board: { side: 'before' } }), target: 'skater animation', strictness: 'medium' }).pass, 'medium: any quality down -> REJECT even with the target up')
  // #8522: "same" on the named quality PASSES with the note — the #8294
  // better-bar reject is gone; the bar is "nothing got worse".
  const flatTarget = applyPassRule({ pairVerdicts: pair({ animation: { side: 'same' } }), target: 'skater animation', strictness: 'medium' })
  ok(flatTarget.pass, 'medium: "same" on the target passes — the bar is "nothing got worse" (#8522, was a reject under #8294)')
  ok(applyPassRule({ pairVerdicts: pair({ animation: { side: 'same' } }), target: 'skater animation', strictness: 'low' }).pass, 'low: only "none went down" is required (the bug-PR bar, #7995)')
  // #8522: the strictness dial no longer tightens the bar — high passes what
  // low passes; the dial rides the record for the trend (#8521 set low first).
  ok(applyPassRule({ pairVerdicts: pair({ animation: { side: 'after' } }), target: 'skater animation', strictness: 'high' }).pass, 'high: target up, none down -> PASS (no closed-gap demand anymore)')
  ok(applyPassRule({ pairVerdicts: pair({ animation: { side: 'same' } }), target: 'skater animation', strictness: 'high' }).pass, 'high: "same" passes too — the bar is "nothing got worse" at EVERY strictness (#8522)')
  // #8522: a quality that went DOWN is the ONLY reject — at every strictness.
  for (const st of ['low', 'medium', 'high']) {
    const w = applyPassRule({ pairVerdicts: pair({ animation: { side: 'before' } }), target: 'skater animation', strictness: st })
    ok(!w.pass && /went DOWN/.test(w.reasons.join(' ')), `${st}: the target going down rejects with the reason the law names`)
  }
  // #8294: the NAMED word every verdict states — the ten verdicts can be counted.
  ok(namedVerdictWord({ pairVerdicts: pair({ animation: { side: 'after' } }), target: 'skater animation' }) === 'BETTER', 'named: target up -> BETTER')
  ok(namedVerdictWord({ pairVerdicts: pair({ animation: { side: 'same' } }), target: 'skater animation' }) === 'SAME', 'named: target flat -> SAME')
  ok(namedVerdictWord({ pairVerdicts: pair({ animation: { side: 'before' } }), target: 'skater animation' }) === 'WORSE', 'named: target down -> WORSE')
  ok(namedVerdictWord({ pairVerdicts: {}, target: 'skater animation' }) === "CAN'T TELL", 'named: nothing judged -> CAN\'T TELL')
  ok(namedVerdictWord({ absScores: { before: { park: 3 }, after: { park: 4 } }, target: 'park', routeChanged: true }) === 'BETTER', 'named: route-changed reads the absolute scores')
  // #8522: formatVerdict carries the note, not the wall — the NAMED line
  // states the relaxed bar, a SAME/CAN'T TELL target rides its NOTE, and a
  // barNote verdict still shows its gaps (nothing is refused at the judge).
  const fvSame = formatVerdict({ verdict: 'PASS', pairVerdicts: pair({ park: { side: 'same' } }), absScores: { before: {}, after: {} }, target: 'park', strictness: 'medium', routeChanged: false, gaps: null, meta: null, targetCant: false, lowWhy: '', run: 'line' })
  ok(fvSame.includes('NAMED: park — SAME on run "line"'), 'format: every verdict states the named quality and its word (#8294, kept by #8522)')
  ok(/only a quality that went WORSE blocks/.test(fvSame), 'format: the NAMED line states the relaxed bar (#8522)')
  ok(/passes with this note attached/.test(fvSame), 'format: a SAME target passes with the note attached (#8522)')
  const fvBar = formatVerdict({ verdict: 'PASS', pairVerdicts: {}, absScores: { before: {}, after: {} }, target: 'park', strictness: 'low', routeChanged: false, gaps: null, meta: null, targetCant: true, lowWhy: 'no run named', run: '', barNote: 'the slice names no run that shows its change' })
  ok(/note: the slice names no run/.test(fvBar) && /a note, not a wall/.test(fvBar) && /NAMED: park — CAN'T TELL/.test(fvBar) && /GAPS:/.test(fvBar),
      'format: a barNote verdict carries the note, states CAN\'T TELL, and still shows the gaps (#8522 — nothing is refused at the judge)')
  ok(/CAN'T TELL on the target — it passes with this note/.test(fvBar), 'format: the tail says the can\'t-tell target passes with the note (#8522)')
  // Route-changed pairs: absolute judging only (#7554: the route moved).
  // #8522: the same relaxation — it blocks ONLY on a score that went DOWN.
  const abs = { before: { animation: 3, board: 3 }, after: { animation: 4, board: 3 } }
  const ar = applyAbsoluteRule({ absScores: abs, target: 'skater animation', strictness: 'medium' })
  ok(ar.pass && ar.absolute === true, 'route-changed: absolute rule passes on target up, none down, and says so')
  ok(!applyAbsoluteRule({ absScores: { before: { animation: 4 }, after: { animation: 3 } }, target: 'skater animation' }).pass, 'route-changed: target down -> REJECT')
  ok(!applyAbsoluteRule({ absScores: { before: { animation: 3, board: 4 }, after: { animation: 4, board: 2 } }, target: 'skater animation' }).pass, 'route-changed: a non-target quality down -> REJECT even with the target up')
  ok(applyAbsoluteRule({ absScores: { before: { animation: 3 }, after: { animation: 3 } }, target: 'skater animation', strictness: 'medium' }).pass, 'route-changed: flat scores pass — only a DROP blocks (#8522, was "target did not go up")')
  // The marker line the gate reads.
  const mk = markerLine('PASS', 'abcdef1234567890')
  ok(mk.startsWith('CRITIC: PASS') && mk.includes('head: abcdef1234567890'), 'marker: CRITIC: PASS + the head it was judged at')
  ok(markerLine('REJECT', 'abc').startsWith('CRITIC: REJECT'), 'marker: REJECT carries the same shape')
  // #8462: zeroCallRecord — the artifact proof, conservative on everything else.
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-zcr-'))
    const rel = 'grind-city/verdicts/head1234567'
    fs.mkdirSync(path.join(dir, rel), { recursive: true })
    const write = (name, rec) => {
      fs.writeFileSync(path.join(dir, rel, name), JSON.stringify(rec, null, 2))
      return createHash('sha256').update(fs.readFileSync(path.join(dir, rel, name))).digest('hex')
    }
    const artSha = write('verdict-art.json', { stamp: 'f', verdict: 'REJECT', barReject: null, meta: { calls: 33, secs: 0, errors: 33 } })
    const okSha = write('verdict-ok.json', { stamp: 'f', verdict: 'REJECT', barReject: null, meta: { calls: 33, secs: 0, errors: 0 } })
    const barSha = write('verdict-bar.json', { stamp: 'f', verdict: 'REJECT', barReject: 'the slice names no run', meta: null })
    ok(zeroCallRecord(dir, `${rel}/verdict-art.json`, artSha), 'zeroCallRecord: a zero-call record (33 calls / 33 errors) is proven an artifact (#8462)')
    ok(!zeroCallRecord(dir, `${rel}/verdict-ok.json`, okSha), 'zeroCallRecord: a healthy record (0 errors) is not an artifact — it still gates')
    ok(!zeroCallRecord(dir, `${rel}/verdict-bar.json`, barSha), 'zeroCallRecord: a #8294 barReject record makes no calls BY LAW — never an artifact')
    // #10733: the judge cache (#10490) — a cache-hot fire rendered judgment
    // from real cached answers, so the store side reads the fire side's
    // rendered bar (critic.mjs), not #8462's calls-only law.
    const hotSha = write('verdict-hot.json', { stamp: 'f', verdict: 'PASS', barReject: null, meta: { calls: 0, secs: 0, errors: 0, cached: 49 } })
    const mixedSha = write('verdict-mixed.json', { stamp: 'f', verdict: 'PASS', barReject: null, meta: { calls: 3, secs: 0, errors: 3, cached: 2 } })
    const deadSha = write('verdict-dead.json', { stamp: 'f', verdict: null, barReject: null, meta: { calls: 0, secs: 0, errors: 0, cached: 0 } })
    ok(!zeroCallRecord(dir, `${rel}/verdict-hot.json`, hotSha), 'zeroCallRecord: a cache-hot record (0 calls, 49 cached, 0 errors) rendered judgment from real cached answers — never an artifact (#10490, #10733)')
    ok(!zeroCallRecord(dir, `${rel}/verdict-mixed.json`, mixedSha), 'zeroCallRecord: every fresh call errored but cache hits still rendered judgment — not an artifact (the rendered bar, #10733)')
    ok(zeroCallRecord(dir, `${rel}/verdict-dead.json`, deadSha), 'zeroCallRecord: zero calls AND zero cache hits is still the #8462 artifact')
    ok(!zeroCallRecord(dir, `${rel}/verdict-art.json`, 'a'.repeat(64)), 'zeroCallRecord: a tampered sha is never PROVEN an artifact — the conservative read stands')
    ok(!zeroCallRecord(dir, `${rel}/verdict-missing.json`, artSha), 'zeroCallRecord: a missing record is never proven an artifact')
    ok(!zeroCallRecord(dir, '', ''), 'zeroCallRecord: a marker with no store line is never proven an artifact')
    fs.rmSync(dir, { recursive: true, force: true })
  }
  // #8342/#8459 + #8522 item 4: the evidence classes — the meta shape
  // validates at filing, round-trips through the parser, and the record
  // verification is the gate's whole trust rule in one leaf function.
  {
    const base = { lane: 'mini', quality: 'feedback effects', area: 'phone controls', run: 'flip' }
    ok(sliceMetaErrors({ ...base }).length === 0, 'a visual slice (no evidence lines) validates as today')
    ok(sliceMetaErrors({ ...base, evidence: 'automated' }).some((e) => /check/.test(e)), 'evidence: automated without a check is refused at filing (#8342)')
    ok(sliceMetaErrors({ ...base, evidence: 'visual' }).some((e) => /known evidence class/.test(e)), 'an unknown evidence class is refused (#8342)')
    ok(sliceMetaErrors({ ...base, evidence: 'automated', check: 'grindphonecheck' }).length === 0, 'evidence: automated + check validates')
    // #8522 item 4: measured — a slice whose change is a measured number.
    ok(sliceMetaErrors({ ...base, evidence: 'measured', check: 'grindstagesc' }).length === 0, 'evidence: measured + check validates (#8522 item 4)')
    ok(sliceMetaErrors({ ...base, evidence: 'measured' }).some((e) => /check/.test(e)), 'evidence: measured without a check is refused (#8522)')
    const m = renderSliceMeta({ ...base, evidence: 'automated', check: 'grindphonecheck' })
    const back = parseSliceMeta(`body\n\n${m}`)
    ok(back.evidence === 'automated' && back.check === 'grindphonecheck' && back.run === 'flip', 'renderSliceMeta round-trips the evidence lines through parseSliceMeta')
    const m2 = renderSliceMeta({ ...base, evidence: 'measured', check: 'grindstagesc' })
    ok(parseSliceMeta(`body\n\n${m2}`).evidence === 'measured', 'renderSliceMeta round-trips the measured class (#8522)')
  }
  {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-evidence-'))
    const rec = { kind: 'evidence', evidence: 'automated', check: 'fixturecheck', pr: 4242, headSha: 'abc123def4567890', verdict: 'PASS', exit: 0, stamp: 'x', durationMs: 1, outputSha256: 'a'.repeat(64), outputTail: 'ok' }
    const rel = evidenceStoreRel('grind-city', 'abc123def4567890', '2026-12-17T23-00-00.000Z')
    ok(EVIDENCE_STORE_RE.test(rel) && rel === 'grind-city/evidence/abc123def4567890/evidence-2026-12-17T23-00-00.000Z.json', 'the store path is the verdicts/ shape, one directory over (#8342)')
    const { sha256 } = fileEvidenceRecord(root, rel, rec)
    ok(validateEvidenceRecord({ storeRoot: root, storeRel: rel, sha256, pr: 4242, headSha: 'abc123def4567890', check: 'fixturecheck' }).ok, 'a filed record re-hashes and verifies against its PR/head/check')
    ok(!validateEvidenceRecord({ storeRoot: root, storeRel: rel, sha256: 'f'.repeat(64), pr: 4242, headSha: 'abc123def4567890', check: 'fixturecheck' }).ok, 'a tampered sha is refused')
    ok(!validateEvidenceRecord({ storeRoot: root, storeRel: rel, sha256, pr: 999, headSha: 'abc123def4567890', check: 'fixturecheck' }).ok, 'a record for another PR is refused')
    ok(!validateEvidenceRecord({ storeRoot: root, storeRel: rel, sha256, pr: 4242, headSha: 'dead1234567890', check: 'fixturecheck' }).ok, 'stale-head evidence is refused')
    ok(!validateEvidenceRecord({ storeRoot: root, storeRel: rel, sha256, pr: 4242, headSha: 'abc123def4567890', check: 'othercheck' }).ok, "a record whose check is not the slice's named check is refused")
    const failRel = 'grind-city/evidence/abc123def4567890/evidence-fail.json'
    const { sha256: sha2 } = fileEvidenceRecord(root, failRel, { ...rec, verdict: 'FAIL', exit: 1 })
    ok(!validateEvidenceRecord({ storeRoot: root, storeRel: failRel, sha256: sha2, pr: 4242, headSha: 'abc123def4567890', check: 'fixturecheck' }).ok, 'a FAIL record never gates (and a failing check files none anyway)')
    const marker = evidenceMarker({ check: 'fixturecheck', headSha: 'abc123def4567890', storeRel: rel, sha256 })
    ok(/^EVIDENCE: automated/m.test(marker) && marker.includes(`store: ${rel}`) && marker.includes(`sha256: ${sha256}`) && marker.includes('check: fixturecheck'), 'the marker carries class, check, head, store path and hash')
    // #8522 item 4: the measured class verifies through the same machinery.
    const mRec = { ...rec, evidence: 'measured' }
    const mRel = 'grind-city/evidence/abc123def4567890/evidence-measured.json'
    const { sha256: mSha } = fileEvidenceRecord(root, mRel, mRec)
    ok(validateEvidenceRecord({ storeRoot: root, storeRel: mRel, sha256: mSha, pr: 4242, headSha: 'abc123def4567890', check: 'fixturecheck' }).ok, 'a measured-class record re-hashes and verifies like the automated one (#8522 item 4)')
    const mMarker = evidenceMarker({ check: 'fixturecheck', headSha: 'abc123def4567890', storeRel: mRel, sha256: mSha, evidence: 'measured' })
    ok(/^EVIDENCE: measured/m.test(mMarker), 'the marker carries the measured class (#8522 item 4)')
    const badRel = 'grind-city/evidence/abc123def4567890/evidence-badclass.json'
    const { sha256: bSha } = fileEvidenceRecord(root, badRel, { ...rec, evidence: 'visual' })
    ok(!validateEvidenceRecord({ storeRoot: root, storeRel: badRel, sha256: bSha, pr: 4242, headSha: 'abc123def4567890', check: 'fixturecheck' }).ok, 'an unknown evidence class never gates (#8522 keeps the class list closed)')
    fs.rmSync(root, { recursive: true, force: true })
  }
  // #10490: the evidence-keyed judge-answer cache. The key is a pure function of
  // the call's exact input (so identical evidence -> identical answers), the
  // store round-trips, and the enable flag honours --store + CRITIC_JUDGE_CACHE.
  {
    const parts = [
      { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } },
      { type: 'image_url', image_url: { url: 'data:image/png;base64,BBBB' } },
      { type: 'text', text: 'NORTH better, SOUTH better, or SAME.' },
    ]
    const meta = { quality: 'park', run: 0, leg: 'pair' }
    const k1 = judgeCacheKey(parts, meta)
    ok(k1 === judgeCacheKey(JSON.parse(JSON.stringify(parts)), meta), 'the key is deterministic: identical parts + meta -> identical key (#10490)')
    ok(k1 !== judgeCacheKey(parts, { ...meta, run: 1 }), 'the run index is in the key - the swapped runs stay distinct samples (#9707 majority preserved)')
    ok(k1 !== judgeCacheKey(parts, { ...meta, leg: 'abs' }), 'the leg is in the key - pair/abs/gap calls never collide')
    ok(k1 !== judgeCacheKey([{ type: 'text', text: 'other' }], meta), 'different input -> different key')
    const moved = [{ type: 'image_url', image_url: { url: 'data:image/png;base64,CCCC' } }, parts[1], parts[2]]
    ok(k1 !== judgeCacheKey(moved, meta), 'a moved sheet (different bytes) -> a different key - the cache misses and the fire judges fresh')
    ok(judgeCacheKey([], {}) === judgeCacheKey([], {}), 'an empty call still keys deterministically')

    // #11925: the key rides the EVIDENCE (each sheet's HTML pre-image sha —
    // the renderer's input), not the screenshot bytes (its output). Chrome's
    // rasterization wanders across fires (~0.4% of tile pixels on
    // byte-identical HTML, under the ledger's 1% materiality threshold), so
    // the byte-keyed cache missed on every fire hours apart — 49 calls, 0
    // hits, twice on 3c32a3a — while the gauge rotated [board] -> [park].
    // Same evidence + jittered render -> the SAME key; moved evidence -> a
    // different key; no evidence -> the legacy byte rule, unchanged.
    const evA = ['a'.repeat(64), 'b'.repeat(64)]
    const kEv = judgeCacheKey(parts, meta, evA)
    const jittered = [
      { type: 'image_url', image_url: { url: 'data:image/png;base64,ZZZZ' } },
      { type: 'image_url', image_url: { url: 'data:image/png;base64,YYYY' } },
      parts[2],
    ]
    ok(kEv === judgeCacheKey(jittered, meta, evA), 'renderer jitter (different sheet bytes, same evidence) -> the SAME key — the cache replays, the gauge does not rotate (#11925)')
    ok(kEv !== judgeCacheKey(parts, meta, ['a'.repeat(64), 'c'.repeat(64)]), 'a moved recording (different evidence) -> a different key — the fire judges fresh (#11925)')
    ok(kEv !== judgeCacheKey(parts, meta, ['a'.repeat(64)]), 'a short evidence array falls back to bytes for the rest — fail-open, never a silent collision (#11925)')
    ok(kEv !== judgeCacheKey(parts, meta, [null, 'b'.repeat(64)]), 'a missing evidence entry falls back to that image\'s bytes — fail-open to the legacy rule (#11925)')
    ok(kEv !== judgeCacheKey(jittered, meta), 'evidence-less keying still rides the bytes — the legacy rule is unchanged for callers that pass no evidence (#11925)')
    ok(kEv !== k1 && kEv !== judgeCacheKey(parts, { ...meta, run: 1 }, evA), 'the evidence key is its own space — no collision with the byte key or across run indexes (#11925)')

    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-judgecache-'))
    const cache = makeJudgeCache(root, 'grind-city')
    ok(cache.dir === path.join(root, 'grind-city', 'judge-cache'), 'the cache lives under <store>/<slug>/judge-cache/')
    ok(cache.get(k1) === null, 'a missing key reads null (fail-open)')
    cache.set(k1, { text: 'NORTH better', secs: 1.2, promptTokens: 10, completionTokens: 5 })
    const back = cache.get(k1)
    ok(back && back.text === 'NORTH better' && back.secs === 1.2 && back.promptTokens === 10, 'set/get round-trips the entry')
    ok(cache.get('f'.repeat(64)) === null, 'an unknown key reads null')
    ok(pruneJudgeCache(cache.dir) === 0, 'a dir under the bound is not pruned')
    ok(pruneJudgeCache(path.join(root, 'no-such-dir')) === 0, 'pruning a missing dir is fail-open (returns 0, never throws)')
    fs.rmSync(root, { recursive: true, force: true })

    const saved = process.env.CRITIC_JUDGE_CACHE
    try {
      ok(judgeCacheEnabled('grind-city') === true, 'a fire with --store caches')
      ok(judgeCacheEnabled('') === false, 'a fire without --store does not - manual runs judge fresh')
      process.env.CRITIC_JUDGE_CACHE = '0'
      ok(judgeCacheEnabled('grind-city') === false, 'CRITIC_JUDGE_CACHE=0 disables the cache (the #8462 sick-endpoint check runs with it off)')
      process.env.CRITIC_JUDGE_CACHE = 'false'
      ok(judgeCacheEnabled('grind-city') === false, 'CRITIC_JUDGE_CACHE=false disables too')
      process.env.CRITIC_JUDGE_CACHE = '1'
      ok(judgeCacheEnabled('grind-city') === true, 'CRITIC_JUDGE_CACHE=1 keeps it on')
    } finally {
      if (saved == null) delete process.env.CRITIC_JUDGE_CACHE
      else process.env.CRITIC_JUDGE_CACHE = saved
    }
  }
  // #11925: the wiring pins. The unit tests above prove the KEY semantics, and
  // section D's two-fire reuse cannot prove the WIRING: its two fires run
  // seconds apart, Chrome renders identically inside that window, so a
  // byte-keyed cache hits there by luck — that is exactly how the bug lived
  // (the real re-fires are hours apart and the renderer wanders ~0.4% of tile
  // pixels over byte-identical HTML). These exact-string pins prove the judge
  // passes each sheet's HTML pre-image sha as the evidence: strip the wiring
  // and these go red while section D stays green.
  {
    const judgeSrc = fs.readFileSync(path.join(SRC, 'scripts', 'critic.mjs'), 'utf8')
    const libSrc = fs.readFileSync(path.join(SRC, 'scripts', 'lib', 'critic.mjs'), 'utf8')
    ok(/sheetSha\[key\] = s\.htmlSha/.test(judgeSrc), 'the composition captures each sheet\'s HTML pre-image sha beside its path (#11925)')
    ok(/const evidence = \[sheetSha\[j\.nKey\], sheetSha\[j\.sKey\]\]/.test(judgeSrc), 'the pair leg keys on both sheets\' pre-images, parallel to the call\'s image parts (#11925)')
    ok(/cacheGet\(parts, \{ quality: j\.q\.key, run: j\.r, leg: \'pair\' \}, evidence\)/.test(judgeSrc)
      && /cacheSet\(parts, \{ quality: j\.q\.key, run: j\.r, leg: \'pair\' \}, evidence, res\)/.test(judgeSrc), 'the pair leg passes the evidence through BOTH cache doors (#11925)')
    ok(/const evidence = \[sheetSha\[j\.key\]\]/.test(judgeSrc), 'the abs leg keys on the sheet\'s pre-image (#11925)')
    ok(/const evidence = \[sheetSha\[`judging\|after\|`\], \.\.\.refSheets\.map/.test(judgeSrc), 'the gaps leg keys on ours\' pre-image + the frozen reference sheets\' bytes (#11925)')
    ok(/htmlSha = createHash\('sha256'\)\.update\(htmlBytes\)/.test(libSrc) && /return \{ path: out, w: sheetW, h: sheetH, htmlSha \}/.test(libSrc), 'buildSheet returns the pre-image sha of the exact bytes it wrote (#11925)')
  }
}

// ------------------------------------------------------------ section B

function gateScenario(tag, opts) {
  const s = buildSandbox(tag, opts)
  const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env)
  const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : ''
  return { s, r, merged: log.includes('merge'), out: (r.stdout || '') + (r.stderr || '') }
}

function sectionB() {
  if (spawnSync('/bin/zsh', ['--version'], { encoding: 'utf8' }).status !== 0) {
    say('B — SKIP: /bin/zsh missing (GitHub runners); the gate replay is Studio-side law (mergecheck\'s pattern)')
    return
  }
  say('B — the merge gate, against the real forge-merge.sh in a sandbox')

  // 1. REJECT blocks the merge (#7781 item 7 — the gate lives in
  //    forge-merge.sh because lanes merge their own PRs).
  {
    const s = buildSandbox('reject', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(`CRITIC: REJECT (head ${s.headOid.slice(0, 7)})\nhead: ${s.headOid}\n\nVERDICT: REJECT`)))
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env)
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : ''
    ok(r.status !== 0 && !log.includes('merge'), 'REJECT stops forge-merge.sh: non-zero exit, gh pr merge never fires')
    ok((r.stderr || '').includes('REJECT') && (r.stderr || '').includes('#7781'), 'the refusal names the critic and the issue')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 2. PASS does not stop it — store-backed (#7995 item 5: the marker names
  //    the verdict record's store path + sha256, and the gate re-hashes it).
  {
    const s = buildSandbox('pass', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(storeBacked(s))))
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env)
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : ''
    ok(log.includes('merge'), 'store-backed PASS lets the merge fire')
    ok(r.status === 0, `forge-merge exits 0 on PASS (got ${r.status})`)
    ok(((r.stdout || '') + (r.stderr || '')).includes('store-backed'), 'the gate says the record was re-hashed (store-backed)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 3. A visible squad slice with NO verdict never merges.
  {
    const { r, merged, out } = gateScenario('none', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    ok(!merged && r.status !== 0, 'no verdict: the merge is refused (the critic runs on every squad merge)')
    ok(out.includes('scripts/critic.mjs judge'), 'the refusal names the command that produces the verdict')
  }
  // 4. A stale verdict (judged at an older head) never gates a merge.
  {
    const s = buildSandbox('stale', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(`CRITIC: PASS (head dead123)\nhead: dead1234567890abcdef\n\nVERDICT: PASS`)))
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env)
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : ''
    ok(!log.includes('merge') && r.status !== 0, 'stale verdict: refused — a verdict at an older head is not a verdict here')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 5. A squad slice that changes nothing a player can see skips the critic.
  {
    const { r, merged, out } = gateScenario('unseen', { labels: SQUAD_LABELS, files: INVISIBLE_FILES, comments: [] })
    ok(merged && r.status === 0, 'non-visible squad PR: the critic skips it and the merge proceeds')
    ok(out.includes('SKIP'), 'the skip is said out loud (how that is decided is on stdout)')
  }
  // 6. A non-squad PR is never gated (the gate must not slow the whole factory).
  {
    const { r, merged } = gateScenario('nosquad', { labels: [{ name: 'game-queue' }], files: VISIBLE_FILES, comments: [] })
    ok(merged && r.status === 0, 'non-squad PR: untouched by the gate')
  }
  // 6b. #9149: the squad signal on the CLOSING ISSUE. A PR that carries no
  //     squad:<game> label of its own — the lane ran forge-merge before kicking
  //     its seat, the #9147 shape — is still a squad slice: the gate reads the
  //     issue's label and blocks the unjudged merge instead of skipping it.
  //     (Prove-red pin: against a gate that keys squadness off the PR label
  //     alone, this scenario merges the slice unjudged.)
  {
    const { r, merged, out } = gateScenario('issuelabel', { labels: [], files: VISIBLE_FILES, comments: [], graphql: closingIssueLabeled(9140, ['building', 'squad:grind-city']), issue: issueBody(9140, 'the terminal wears its fit-out') })
    ok(!merged && r.status !== 0, 'unlabeled PR closing a squad issue: the merge is refused (#9149: the issue label is the signal — no more fail-open on a forgotten seat kick)')
    ok(out.includes('squad:grind-city') && out.includes('#9149'), 'the refusal names the squad and the issue-side signal')
  }
  // 6c. The issue-side signal decides squadness only — the verdict law is
  //     unchanged: a store-backed PASS at the current head still merges.
  {
    const s = buildSandbox('issuelabel-pass', { labels: [], files: VISIBLE_FILES, comments: [], graphql: closingIssueLabeled(9140, ['squad:grind-city']), issue: issueBody(9140, 'the slice issue') })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(storeBacked(s, { file: 'verdict-issuelabel.json' }))))
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env)
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : ''
    ok(log.includes('merge') && r.status === 0, 'issue-labeled slice with a store-backed PASS merges (only squadness changed, not the verdict law)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 6d. Guard: the fix must not gate the fleet — a PR whose closing issue
  //     carries no squad label is still skipped.
  {
    const { r, merged, out } = gateScenario('issueplain', { labels: [{ name: 'game-queue' }], files: VISIBLE_FILES, comments: [], graphql: closingIssueLabeled(9149, ['bug']), issue: issueBody(9149, 'a harness bug') })
    ok(merged && r.status === 0 && out.includes('SKIP'), 'PR and closing issue both squad-less: still skipped (the gate must not slow the whole factory)')
  }
  // 6e. The visibility law still applies to the issue-side signal (#7781 item 7).
  {
    const { r, merged } = gateScenario('issueunseen', { labels: [], files: INVISIBLE_FILES, comments: [], graphql: closingIssueLabeled(9140, ['squad:grind-city']), issue: issueBody(9140, 'x') })
    ok(merged && r.status === 0, 'issue-labeled but player-invisible PR: the critic still skips it')
  }
  // 7. Trust: a stranger-shaped CRITIC: PASS is not a verdict.
  {
    const s = buildSandbox('stranger', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(`CRITIC: PASS\nhead: ${s.headOid}`, 'NONE')))
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(r.status === 2, 'a comment from a stranger cannot open a merge (trust gate: only OWNER/MEMBER/COLLABORATOR markers count)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 8. criticgate's own exit codes, directly.
  {
    const s = buildSandbox('codes', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(`CRITIC: REJECT\nhead: ${s.headOid}`)))
    const rej = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(storeBacked(s, { file: 'verdict-codes.json' }))))
    const pas = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify([]))
    const non = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(rej.status === 1 && pas.status === 0 && non.status === 2, 'criticgate exit codes: REJECT=1, PASS=0, missing=2')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 9. Three rejects name the #8522 rule (item 3: nothing parks on Jon)
  //    without blocking differently.
  {
    const s = buildSandbox('thrice', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    const three = [
      comment('CRITIC: REJECT\nhead: a1', 'OWNER', '2026-12-15T16:00:00Z'),
      comment('CRITIC: REJECT\nhead: a2', 'OWNER', '2026-12-15T17:00:00Z'),
      comment(`CRITIC: REJECT\nhead: ${s.headOid}`, 'OWNER', '2026-12-15T18:00:00Z'),
    ].flat()
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(three))
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(r.status === 1 && (r.stderr || '').includes('#8522 item 3') && !(r.stderr || '').includes('waiting-jon'), 'three rejects on one slice: the gate names the #8522 rule (take another slice, nothing parks on Jon)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 10. #7995 item 5: a bare hand-written PASS — the old exploit, every lane
  //     posts as the same account on the same machine — is not a verdict.
  {
    const s = buildSandbox('barepass', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(`CRITIC: PASS (head ${s.headOid.slice(0, 7)})\nhead: ${s.headOid}\n\nVERDICT: PASS`)))
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(r.status === 2 && /not store-backed/.test(r.stderr || ''), 'a hand-written CRITIC: PASS is refused: exit 2, "not store-backed" (#7995 item 5) — a comment is not a verdict')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 11. The marker, the store record and THIS PR must agree — each disagreement
  //     is refused with exit 2 and says which one broke.
  {
    const s = buildSandbox('agree', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
    const gate = () => run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(storeBacked(s, { tamperSha: 'f'.repeat(64), file: 'verdict-tampered.json' }))))
    let r = gate()
    ok(r.status === 2 && /sha256 does not match/.test(r.stderr || ''), 'a marker whose hash does not match the store record is refused (#7995)')
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(storeBacked(s, { pr: 999, file: 'verdict-otherpr.json' }))))
    r = gate()
    ok(r.status === 2 && /PR #999/.test(r.stderr || ''), 'a record filed for another PR never gates this merge (#7995)')
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(storeBacked(s, { verdict: 'REJECT', markerVerdict: 'PASS', file: 'verdict-mismatch.json' }))))
    r = gate()
    ok(r.status === 2 && /disagree/.test(r.stderr || ''), 'a record that says REJECT behind a PASS marker is refused (#7995)')
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(storeBacked(s, { file: 'verdict-absent.json', absent: true }))))
    r = gate()
    ok(r.status === 2 && /cannot read the store record/.test(r.stderr || ''), 'a marker pointing at a store record that was never filed is refused (#7995)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 12. #8342/#8459: the automated-evidence class — a DOM slice whose canvas
  //     is byte-identical merges on its store-backed evidence record.
  {
    const s = buildSandbox('autoev', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8367), issue: issueBody(8367, AUTO_META()) })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(evidenceBacked(s))))
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(r.status === 0 && /automated evidence/.test(r.stdout || ''), 'an automated slice with a valid EVIDENCE record passes the gate (#8342: the record IS the judgment)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 12b. #8522 item 4: the measured-evidence class — a slice whose change is
  //      a measured number merges on the posted before/after numbers from
  //      its pinned check, same machinery one word over.
  {
    const s = buildSandbox('mev', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8321), issue: issueBody(8321, MEASURED_META()) })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(evidenceBacked(s, { evidence: 'measured', check: 'grindstagesc', file: 'evidence-measured.json' }))))
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(r.status === 0 && /measured evidence/.test(r.stdout || ''), 'a measured slice with a valid EVIDENCE record passes the gate (#8522 item 4: the posted numbers ARE the judgment)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 13. The class blocks without a record — and names the writer that makes one.
  {
    const s = buildSandbox('autoev-none', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8367), issue: issueBody(8367, AUTO_META()) })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify([]))
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(r.status === 2 && /critic\.mjs evidence/.test(r.stderr || ''), 'no EVIDENCE marker on an automated slice: refused, the writer is named (#8342)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 14. Every disagreement between marker, record and slice is refused.
  {
    const s = buildSandbox('autoev-break', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8367), issue: issueBody(8367, AUTO_META()) })
    const gate = () => run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    const set = (body) => fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(body)))
    set(evidenceBacked(s, { tamperSha: 'f'.repeat(64), file: 'evidence-tampered.json' }))
    let r = gate()
    ok(r.status === 2 && /sha256 does not match/.test(r.stderr || ''), 'a tampered evidence hash is refused (#8342)')
    set(evidenceBacked(s, { pr: 999, file: 'evidence-otherpr.json' }))
    r = gate()
    ok(r.status === 2 && /PR #999/.test(r.stderr || ''), 'evidence for another PR never gates (#8342)')
    set(evidenceBacked(s, { check: 'othercheck', file: 'evidence-othercheck.json' }))
    r = gate()
    ok(r.status === 2 && /named check/.test(r.stderr || ''), "evidence whose check is not the slice's named check never gates (#8342)")
    set(evidenceBacked(s, { head: 'dead1234567890abcdef0000000000000000000', file: 'evidence-stalehead.json' }))
    r = gate()
    ok(r.status === 2 && /stale evidence never gates/.test(r.stderr || ''), 'evidence at a stale head never gates (#8342)')
    set(evidenceBacked(s, { verdict: 'FAIL', exit: 1, file: 'evidence-fail.json' }))
    r = gate()
    ok(r.status === 2 && /passing check/.test(r.stderr || ''), 'a FAIL record never gates (#8342)')
    set(evidenceBacked(s, { file: 'evidence-absent.json', absent: true }))
    r = gate()
    ok(r.status === 2 && /cannot read the store record/.test(r.stderr || ''), 'evidence pointing at a record that was never filed is refused (#8342)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 15. The #8364 shape: an OLDER mechanical REJECT (the canvas pair-leg
  //     reading SAME on a DOM slice) + fresh evidence — the merge fires.
  {
    const s = buildSandbox('autoev-oldreject', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8367), issue: issueBody(8367, AUTO_META()) })
    const two = [
      comment(`CRITIC: REJECT (head ${s.headOid.slice(0, 7)})\nhead: ${s.headOid}\n\nVERDICT: REJECT\nNAMED: feedback effects — SAME on run "flip"`, 'OWNER', '2026-12-15T18:00:00Z'),
      comment(evidenceBacked(s), 'OWNER', '2026-12-15T19:00:00Z'),
    ].flat()
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(two))
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env)
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : ''
    ok(log.includes('merge') && r.status === 0, 'the #8364 shape: an older mechanical REJECT + fresh automated evidence — the merge fires (#8342)')
    ok(/automated evidence/.test((r.stdout || '') + (r.stderr || '')), 'the gate says the automated record is the judgment')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 16. A NEWER trusted REJECT at the current head still blocks — the
  //     conservative direction needs no proof (#7995).
  {
    const s = buildSandbox('autoev-newreject', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8367), issue: issueBody(8367, AUTO_META()) })
    const two = [
      comment(evidenceBacked(s), 'OWNER', '2026-12-15T18:00:00Z'),
      comment(`CRITIC: REJECT (head ${s.headOid.slice(0, 7)})\nhead: ${s.headOid}\n\nVERDICT: REJECT\nNAMED: feedback effects — WORSE`, 'OWNER', '2026-12-15T19:00:00Z'),
    ].flat()
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(two))
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env)
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : ''
    ok(!log.includes('merge') && r.status !== 0, 'a newer REJECT at the current head still blocks the automated class (#8342 keeps the conservative direction)')
    ok(/newer than the automated evidence/.test((r.stdout || '') + (r.stderr || '')), 'the refusal says which verdict won and why')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 17. The class is the META's, not the marker's: an EVIDENCE marker on a
  //     slice that named no class opens nothing — today's law stands.
  {
    const s = buildSandbox('autoev-visualmeta', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8321), issue: issueBody(8321, VISUAL_META) })
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(comment(evidenceBacked(s))))
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(r.status === 2 && /no CRITIC verdict/.test(r.stderr || ''), 'an EVIDENCE marker on a slice that named no class opens nothing (#8342: the meta decides)')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
  // 18. The writer, end to end in the sandbox on the fake gh: the dirty and
  //     mismatch refusals, a failing check files nothing, and a passing check
  //     files the record + posts the marker the gate then reads — the whole
  //     #8342 loop.
  {
    const s = buildSandbox('writer', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [], graphql: closingIssue(8367), issue: issueBody(8367, AUTO_META()) })
    // The writer's modules + the check itself live in the lane worktree.
    // #13356: lib/critic.mjs now imports lib/squads.mjs (the exhibit-set
    // reader validates through parseSquadFile — one schema voice), and
    // squads.mjs is a leaf over lib/laneNames.mjs; both ride the copy or the
    // writer dies at import time in the sandbox.
    for (const f of ['scripts/critic.mjs', 'scripts/lib/critic.mjs', 'scripts/lib/chromeboot.mjs', 'scripts/lib/scrub.mjs', 'scripts/lib/judgecache.mjs', 'scripts/lib/squads.mjs', 'scripts/lib/laneNames.mjs']) {
      fs.mkdirSync(path.dirname(path.join(s.lane, f)), { recursive: true })
      fs.copyFileSync(path.join(SRC, f), path.join(s.lane, f))
    }
    const writer = () => run('node', [path.join(s.lane, 'scripts', 'critic.mjs'), 'evidence', '--pr', '4242', '--store', 'grind-city'], s.lane, s.env)
    const commit = (msg) => { git(['add', '-A'], s.lane, s.env); git(['commit', '-qm', msg], s.lane, s.env) }
    const push = () => git(['push', '-q', 'origin', 'forge/testcritic'], s.lane, s.env)
    const setCheck = (script) => fs.writeFileSync(path.join(s.lane, 'package.json'), JSON.stringify({ name: 'fixture', private: true, scripts: { fixturecheck: script } }))
    // a. a dirty worktree is refused — the record binds to HEAD.
    setCheck('echo evidence-ok')
    fs.writeFileSync(path.join(s.lane, 'scratch.txt'), 'uncommitted\n')
    let r = writer()
    ok(r.status === 2 && /dirty/.test(r.stderr || ''), 'the writer refuses a dirty worktree (#8342: the record binds to HEAD)')
    fs.rmSync(path.join(s.lane, 'scratch.txt'))
    // b. a HEAD that is not the PR's is refused — commit, do NOT push.
    commit('the fixture check + the writer')
    r = writer()
    ok(r.status === 2 && /PR branch's worktree/.test(r.stderr || ''), 'the writer refuses a HEAD that is not the PR head (#8342)')
    push()
    // c. a FAILING check files nothing and posts nothing.
    setCheck('exit 3')
    commit('a check that fails'); push()
    r = writer()
    ok(r.status === 1 && /FAILED/.test(r.stderr || ''), 'a failing check: the writer exits 1 and says FAILED')
    ok(!fs.existsSync(s.env.FAKE_POSTED) && /no record filed/.test(r.stderr || ''), 'a failing check files no record and posts no marker (#8342)')
    // d. the PASSING check: record on disk, marker posted, gate reads it.
    setCheck('echo evidence-ok')
    commit('the check passes'); push()
    r = writer()
    ok(r.status === 0 && /EVIDENCE: automated/.test(r.stdout || ''), 'the passing check: the writer files the record and posts the marker')
    const posted = fs.existsSync(s.env.FAKE_POSTED) ? fs.readFileSync(s.env.FAKE_POSTED, 'utf8') : ''
    ok(/EVIDENCE: automated/.test(posted) && /store: grind-city\/evidence\//.test(posted) && /sha256:/.test(posted), 'the posted marker carries class, store path and hash')
    const head = git(['rev-parse', 'HEAD'], s.lane, s.env).stdout.trim()
    const recDir = path.join(s.root, 'Dev', 'forge-squads', 'grind-city', 'evidence', head)
    ok(fs.existsSync(recDir) && fs.readdirSync(recDir).length >= 1, 'the record is on disk under <slug>/evidence/<head>/')
    // The posted marker is now "on the PR": the comments fixture answers it.
    const bodies = posted.split('@@@COMMENT@@@').map((b) => b.trim()).filter(Boolean)
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify(bodies.map((body) => ({ body, created_at: '2026-12-17T23:30:00Z', author_association: 'OWNER', user: { login: 'jalfern' } }))))
    const g = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, s.env)
    ok(g.status === 0 && /automated evidence/.test(g.stdout || ''), 'the gate reads the marker the writer posted — the #8342 loop closes in the sandbox')
    fs.rmSync(s.root, { recursive: true, force: true })
  }
}

// ------------------------------------------------------------ section C

const REPLAY_PAIRS = [['shipped', 'frozen'], ['shipped', 'half'], ['shipped', 'feet'], ['shipped', 'shipped']]
const CLIPS = ['shipped', 'frozen', 'half', 'feet']
// The bar is #7554's eye leg (10/12), scaled to however many pairs the pixel
// proof leaves in it (Jon's #7836 answer: if 'half' is not visibly damaged on
// the pinned frames it leaves the bar and the bar becomes 3 pairs).
const barFor = (units) => Math.ceil((units * 10) / 12)

// Jon's #7836 answer, item 1 — pin the frames: the capture records the game
// sha it captured at, and criticcheck refuses a re-capture whose sha differs
// from the pinned one. The bar is measured on the frames that produced
// 10/12, not on a re-capture whose ground truth is in doubt. The pinned
// frames predate the pin feature, so their provenance is #7554's own report.
function pinnedFrames(framesDir) {
  // docs/forge/ — NOT scripts/squads/: that dir is squad configs, and
  // squadcheck refuses a json without a "game" slug there (#7837's static red).
  const pinPath = path.join(SRC, 'docs', 'forge', '1b-pin.json')
  if (!fs.existsSync(pinPath)) return { err: 'no pin at docs/forge/1b-pin.json' }
  const pin = JSON.parse(fs.readFileSync(pinPath, 'utf8'))
  const capPath = path.join(framesDir, 'capture.json')
  if (fs.existsSync(capPath)) {
    const cap = JSON.parse(fs.readFileSync(capPath, 'utf8'))
    if (cap.gameSha !== pin.gameSha) {
      return { err: `refusing a re-capture: capture sha ${String(cap.gameSha).slice(0, 7)} != pinned ${String(pin.gameSha).slice(0, 7)} — the bar rides the frames that produced 10/12 (Jon's #7836 answer)` }
    }
    return { pin, legacy: false }
  }
  if (!fs.existsSync(path.join(framesDir, 'report-7554.md'))) {
    return { err: `${framesDir} carries neither capture.json nor report-7554.md — neither a pinned re-capture nor the #7554 artifact set` }
  }
  return { pin, legacy: true }
}

// The in-box pixel proof (#7554's proof.py: the same skater box, the same
// mean-difference metric) re-run on the pinned frames — Jon's #7836 answer:
// if 'half' is not visibly damaged there, it leaves the bar.
function pixelProof(framesDir) {
  const py = [
    'import json, sys',
    'from PIL import Image, ImageChops, ImageStat',
    'D = sys.argv[1]',
    'BX0, BX1, BY0, BY1 = 0.30, 0.72, 0.10, 0.78',
    'def md(a, b, box=None):',
    '    if box: a = a.crop(box); b = b.crop(box)',
    '    return sum(ImageStat.Stat(ImageChops.difference(a.convert("RGB"), b.convert("RGB"))).mean) / 3.0',
    'out = {}',
    'for v in ["frozen", "half", "feet"]:',
    '    rows = []',
    '    for i in range(12):',
    '        s = Image.open(f"{D}/frame-shipped-{i:02d}.png")',
    '        g = Image.open(f"{D}/frame-{v}-{i:02d}.png")',
    '        W, H = s.size',
    '        box = (int(BX0*W), int(BY0*H), int(BX1*W), int(BY1*H))',
    '        mi = md(s, g, box); allt = md(s, g)',
    '        bw, bh = box[2]-box[0], box[3]-box[1]',
    '        rows.append((mi, (allt*W*H - mi*bw*bh)/(W*H - bw*bh)))',
    '    out[v] = {"in": sum(r[0] for r in rows)/len(rows), "out": sum(r[1] for r in rows)/len(rows)}',
    'print(json.dumps(out))',
  ].join('\n')
  try {
    const r = spawnSync('python3', ['-c', py, framesDir], { encoding: 'utf8', timeout: 180000 })
    if (r.status !== 0) return null
    return JSON.parse(r.stdout)
  } catch { return null }
}

// The exact per-run orders #7554's eye leg ran (legs-eye.jsonl), so format
// (a) replays the same presentation the 10/12 was measured on.
function eyeOrders(framesDir) {
  const orders = {}
  try {
    for (const line of fs.readFileSync(path.join(framesDir, 'legs-eye.jsonl'), 'utf8').split('\n')) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      const key = `${r.pair[0]}|${r.pair[1]}`
      if (!orders[key]) orders[key] = []
      orders[key][r.run] = r.order
    }
  } catch { /* no record: alternate the order */ }
  return (x, y, u) => orders[`${x}|${y}`]?.[u] || (u % 2 === 0 ? [x, y] : [y, x])
}

async function sectionC() {
  say('C — live replay: #7554\'s pinned frames through BOTH question formats (Jon\'s #7836 answer)')
  const framesDir = process.argv.includes('--frames')
    ? process.argv[process.argv.indexOf('--frames') + 1]
    : '/tmp/forge/squads1b'
  if (!fs.existsSync(framesDir)) {
    say(`  SKIP — no #7554 frames at ${framesDir} (regenerate: scripts/squads1bcapture.mjs on the throwaway qa/squads1b branch)`)
    return
  }
  const pinned = pinnedFrames(framesDir)
  if (pinned.err) { ok(false, `frames pin: ${pinned.err}`); return }
  ok(true, `frames pin: ${pinned.legacy ? 'the #7554 artifact set (report-7554.md provenance — the frames predate capture.json)' : 'capture sha matches the pin'} — captured at ${String(pinned.pin.gameSha).slice(0, 7)} on ${pinned.pin.branch}`)
  let ep
  try { ep = await resolveEndpoint(process.env.CRITIC_PROVIDER || 'omlx') } catch (e) {
    say(`  SKIP — no judge endpoint (${String(e.message).split('\n')[0].slice(0, 90)})`)
    return
  }
  say(`  judge: ${ep.model} on ${ep.machine} via ${ep.base} — every verdict records model + machine`)

  // The pixel proof decides whether 'half' stays in the bar.
  let pairs = REPLAY_PAIRS
  const proof = pixelProof(framesDir)
  if (!proof) { ok(false, 'the in-box pixel proof ran (python3 + PIL)'); return }
  const h = proof.half
  const halfVisible = h.in >= 1.0 && h.in >= 3 * h.out
  say(`  pixel proof (mean in-box/out-box): frozen ${proof.frozen.in.toFixed(2)}/${proof.frozen.out.toFixed(2)}, half ${h.in.toFixed(2)}/${h.out.toFixed(2)}, feet ${proof.feet.in.toFixed(2)}/${proof.feet.out.toFixed(2)}`)
  if (halfVisible) {
    ok(true, `half is visibly damaged on the pinned frames (in-box ${h.in.toFixed(2)} vs out-box ${h.out.toFixed(2)}) — it stays in the bar`)
  } else {
    ok(true, `half is NOT visibly damaged on the pinned frames (in-box ${h.in.toFixed(2)} vs out-box ${h.out.toFixed(2)}) — it leaves the bar; the bar becomes 3 pairs (Jon's #7836 answer)`)
    pairs = REPLAY_PAIRS.filter((p) => p[1] !== 'half')
  }

  // Sheets: per clip per word — the word printed ON the sheet (#7554: never
  // by position). 12 frames per clip, 4x3, #7554's territory (~1940px wide).
  const outDir = path.join('/tmp/forge/critic', `replay-${Date.now()}`)
  fs.mkdirSync(outDir, { recursive: true })
  const sheets = {}
  try {
    for (const clip of CLIPS) {
      const frames = []
      for (let i = 0; i < 12; i++) {
        const f = path.join(framesDir, `frame-${clip}-${String(i).padStart(2, '0')}.png`)
        if (fs.existsSync(f)) frames.push(f)
      }
      if (frames.length < 8) { say(`  SKIP — clip "${clip}" has only ${frames.length}/12 frames at ${framesDir}`); return }
      // The burned-in clip time (#7554's tiles carried m:ss.cc per tile; the
      // capture's probe JSON holds the exact ticks). Without it the sheet is
      // still composed — the label strip is fidelity, not a gate.
      let labels = null
      try {
        const probe = JSON.parse(fs.readFileSync(path.join(framesDir, `probe-${clip}.json`), 'utf8'))
        if (Array.isArray(probe.ticksAt) && probe.ticksAt.length === frames.length) labels = probe.ticksAt.map(fmtTick)
      } catch { /* no probe data: unlabeled tiles */ }
      for (const word of ['NORTH', 'SOUTH']) {
        sheets[`${clip}|${word}`] = (await buildSheet({ frames, word, labels, out: path.join(outDir, `${clip}-${word}.png`) })).path
      }
    }
  } catch (e) {
    say(`  SKIP — sheet composition failed: ${String(e.message).split('\n')[0].slice(0, 90)}`)
    return
  }
  say(`  ${Object.keys(sheets).length} sheets composed in ${outDir}`)

  const meta = { calls: 0, secs: 0, promptTokens: 0, completionTokens: 0, errors: 0 }
  const note = (r) => { meta.calls++; meta.secs = +(meta.secs + r.secs).toFixed(1); meta.promptTokens += r.promptTokens || 0; meta.completionTokens += r.completionTokens || 0; if (r.error) meta.errors++ }

  const quality = 'skater animation'

  // ---- format (a): #7554's exact question and labels as that report ran
  // them — the original 4x3 sheets (time-burned, no printed word), presented
  // positionally (first image = A, second = B), the same per-run orders
  // legs-eye.jsonl recorded. ONE fresh call per verdict: the 10/12 was one
  // run of twelve.
  const orderFor = eyeOrders(framesDir)
  const sheetsA = {}
  for (const clip of CLIPS) {
    const s = path.join(framesDir, `sheet-${clip}.png`)
    if (fs.existsSync(s)) sheetsA[clip] = s
  }
  let formatA = null
  if (Object.keys(sheetsA).length === CLIPS.length) {
    const callsA = []
    pairs.forEach(([x, y], pi) => {
      for (let u = 0; u < 3; u++) callsA.push({ pi, pair: [x, y], u, order: orderFor(x, y, u) })
    })
    const resA = await pool(callsA, 3, async (j) => {
      const res = await judgeCall({ ep, parts: pairCallPartsA({ firstPath: sheetsA[j.order[0]], secondPath: sheetsA[j.order[1]], quality }) })
      note(res)
      return { ...j, ...res, judge: { model: ep.model, machine: ep.machine }, answer: parseVerdictA(res.text) }
    })
    let rightA = 0, namedA = 0, secondA = 0
    const rowsA = []
    for (const r of resA) {
      const control = r.pair[0] === r.pair[1]
      const physical = r.answer === 'A' ? r.order[0] : r.answer === 'B' ? r.order[1] : null
      const isNamed = r.answer === 'A' || r.answer === 'B'
      if (isNamed) { namedA++; if (physical === r.order[1]) secondA++ }
      const isRight = control ? r.answer === 'NEITHER' : physical === r.pair[1]
      if (isRight) rightA++
      rowsA.push({ pair: r.pair, u: r.u, order: r.order, answer: r.answer, verdict: r.answer, truth: control ? 'NEITHER' : r.pair[1], right: isRight, judge: r.judge })
    }
    const controlA = rowsA.filter((r) => r.pair[0] === r.pair[1])
    formatA = { right: rightA, total: rowsA.length, bar: barFor(rowsA.length), named: namedA, second: secondA, controlClean: controlA.length === 3 && controlA.every((r) => r.answer === 'NEITHER'), rows: rowsA }
    say('')
    for (const r of rowsA) {
      say(`  (a) ${r.pair[0]} vs ${r.pair[1]} run ${r.u}: order ${r.order.join('/')} -> ${r.answer} truth=${r.truth} ${r.right ? 'ok' : 'MISS'} [${r.judge.model} on ${r.judge.machine}]`)
    }
    say(`  format (a): ${rightA}/${rowsA.length} right (bar >=${formatA.bar}) — position bias: ${secondA}/${namedA} side-naming answers picked the second-position sheet`)
  } else {
    say('  SKIP format (a) — the original #7554 sheets are not all in the frames dir')
  }

  // ---- format (b): the engine's current question — named sheets, description
  // first. Each verdict unit = TWO fresh calls, the order swapped between
  // them (#7554's agreement rule: a verdict counts only if both runs agree,
  // otherwise "can't tell").
  const units = []
  pairs.forEach(([x, y], pi) => {
    for (let u = 0; u < 3; u++) units.push({ pi, pair: [x, y], u })
  })
  const calls = []
  for (const unit of units) {
    for (let c = 0; c < 2; c++) {
      const order = c === 0 ? unit.pair : [unit.pair[1], unit.pair[0]] // swapped
      calls.push({ ...unit, c, order })
    }
  }
  const results = await pool(calls, 3, async (j) => {
    const res = await judgeCall({ ep, parts: pairCallParts({ nPath: sheets[`${j.order[0]}|NORTH`], sPath: sheets[`${j.order[1]}|SOUTH`], quality }) })
    note(res)
    return { ...j, ...res, answer: parseVerdict(res.text) }
  })

  // Tally: one verdict per unit (the two swapped calls must agree).
  let right = 0
  const byUnit = new Map()
  for (const r of results) {
    const key = `${r.pi}:${r.u}`
    if (!byUnit.has(key)) byUnit.set(key, [])
    byUnit.get(key).push(r)
  }
  const unitRows = []
  for (const [key, rs] of byUnit) {
    const [piS, uS] = key.split(':').map(Number)
    const [x, y] = pairs[piS]
    const ordered = rs.sort((a, b) => a.c - b.c)
    const v = runPairVerdict(ordered.map((r) => ({ answer: r.answer, order: r.order })))
    const control = x === y
    const truth = control ? 'same' : 'shipped' // the intact side is better; the control is SAME
    const isRight = v.side === truth
    if (isRight) right++
    unitRows.push({ pair: [x, y], u: uS, verdict: v.side, truth, right: isRight, answers: ordered.map((r) => r.answer), judge: { model: ep.model, machine: ep.machine } })
  }
  const controlRows = unitRows.filter((r) => r.pair[0] === r.pair[1])
  const controlClean = controlRows.length === 3 && controlRows.every((r) => r.verdict === 'same')
  // Position bias on format (b): the second image of every call is the SOUTH
  // sheet, so a SOUTH answer is a second-position pick.
  const namedB = results.filter((r) => r.answer === 'NORTH' || r.answer === 'SOUTH')
  const secondB = results.filter((r) => r.answer === 'SOUTH')
  say('')
  for (const r of unitRows) {
    say(`  (b) ${r.pair[0]} vs ${r.pair[1]} run ${r.u}: verdict=${r.verdict} truth=${r.truth} ${r.right ? 'ok' : 'MISS'} (calls: ${r.answers.join('/')}) [${r.judge.model} on ${r.judge.machine}]`)
  }
  say(`  format (b): ${right}/${unitRows.length} right (bar >=${barFor(unitRows.length)}) — position bias: ${secondB.length}/${namedB.length} side-naming calls picked the second-position sheet`)
  say('')
  const bBar = barFor(unitRows.length)
  const aClears = formatA ? formatA.right >= formatA.bar : false
  const bClears = right >= bBar
  if (formatA) {
    ok(formatA.right >= formatA.bar || bClears, `a replay clears the bar on the judge's machine (${ep.machine}) — (a) ${formatA.right}/${formatA.total}, (b) ${right}/${unitRows.length}`)
    ok(formatA.controlClean, 'format (a) control clean: NEITHER in all three control verdicts')
  } else {
    ok(bClears, `replay: ${right}/${unitRows.length} verdict units right (bar >=${bBar})`)
  }
  ok(controlClean, 'control clean: the shipped-vs-shipped control answered SAME in all three units (it never slipped)')
  ok(meta.errors === 0, `every judge call answered (${meta.calls} calls, ${meta.secs}s, ${meta.promptTokens} prompt tokens, ${meta.completionTokens} completion tokens on ${ep.machine})`)
  ok(meta.promptTokens > 0 && meta.secs > 0, 'the verdict reports seconds and tokens per call (#7781 "Done when")')
  // Jon's #7836 answer, item 2: if (a) clears the bar and (b) does not, the
  // engine goes back to (a) and keeps only the order-swap as a reported
  // number, not as a veto.
  if (formatA && aClears && !bClears) {
    say('  Jon\'s rule fires: (a) clears and (b) does not — the engine goes back to format (a); the order-swap stays a reported number, not a veto.')
  } else if (formatA && !aClears && bClears) {
    say('  (b) clears alone — the engine keeps its current format; (a) is reported as the weaker interface.')
  } else if (formatA && !aClears && !bClears) {
    say('  Neither format clears — nothing merges on this replay ("Nothing merges until a replay clears on the machine that serves the judge"); the measurement stands as the report.')
  } else if (formatA) {
    say('  Both formats clear — the engine keeps its current format; both tallies are reported.')
  }
  const record = {
    stamp: Date.now(), machine: ep.machine, model: ep.model, base: ep.base, quality,
    framesDir, pinnedSha: pinned.pin.gameSha, proof,
    formatA, formatB: { right, total: unitRows.length, bar: bBar, named: namedB.length, second: secondB.length, controlClean, meta, units: unitRows },
  }
  fs.writeFileSync(path.join(outDir, 'replay.json'), JSON.stringify(record, null, 2))
  say(`  record: ${path.join(outDir, 'replay.json')}`)
}

// ------------------------------------------------------------ section D
// #7995 — the judge on the recorder's NATIVE layout (run-<id>-judge/ +
// run-<id>-game/ fixture dirs — the shape that crashed it: camSplit read a
// native recording as single-camera, skipped the game camera, and the game
// qualities then referenced sheets that were never composed), the run/bug
// pass law, the gap step against the frozen sheets, and the store-backed
// marker end to end — judge files the record, hashes it, posts the marker,
// the gate re-reads it. All through a MOCK endpoint (CRITIC_URL/KEY/MODEL)
// in the sandbox's fake gh: no oMLX, no game, no dev server. It needs Chrome
// for the sheet stage; without one the leg SKIPs like C skips without frames.

const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function mkNativeRec(dir, runIds) {
  for (const r of runIds) for (const cam of ['judge', 'game']) {
    const d = path.join(dir, `run-${r}-${cam}`)
    fs.mkdirSync(d, { recursive: true })
    for (let i = 0; i < 2; i++) fs.writeFileSync(path.join(d, `frame-${String(i).padStart(2, '0')}.png`), TINY_PNG)
  }
}

function mockJudgeServer({ sick = false } = {}) {
  // The engine's three question shapes, answered deterministically: the pair
  // question -> SAME (the honest read of two identical fixture recordings),
  // the absolute question -> SCORE: 3, the gap question -> three numbered
  // gaps (and the image count is recorded: ours + EVERY frozen sheet).
  // sick: the #8462 window — /models answers, every chat call 500s.
  // #13356: `asked` records the quality EVERY question names — the e2e proof
  // that a squad's exhibit set keeps the judge off categories the game cannot
  // exhibit (the question text carries the quality's name, verbatim).
  const state = { gapImages: 0, calls: 0, asked: [] }
  const server = http.createServer((req, res) => {
    if (req.url === '/models') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ data: [{ id: 'mock-judge' }] })); return }
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      if (sick) { res.statusCode = 500; res.end('the judge endpoint is down'); return }
      state.calls++
      let answer = 'SAME'
      try {
        const text = JSON.stringify(JSON.parse(body).messages?.[0]?.content || [])
        const q = /On (.+?), describe what differs/.exec(text) || /Score this sheet 1 to 5 on (.+?)\./.exec(text)
        if (q) state.asked.push(q[1])
        if (/NORTH better, SOUTH better, or SAME/.test(text)) answer = 'SAME'
        else if (/Score this sheet 1 to 5/.test(text)) answer = 'SCORE: 3'
        else if (/biggest gaps/.test(text)) { state.gapImages = (text.match(/data:image\/png/g) || []).length; answer = '1. gap one\n2. gap two\n3. gap three' }
      } catch { /* unparseable request: SAME */ }
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { content: answer } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }))
    })
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, state, port: server.address().port })))
}

async function sectionD() {
  say('D — #7995 + #8522 + #10490 + #13356: native-layout judge, the run/bug law, the relaxed bar (only WORSE blocks), the notes, frozen-sheet gaps, the squad exhibit set, store-backed marker, evidence-cache reuse (mock endpoint)')
  const s = buildSandbox('judgelaw', { labels: SQUAD_LABELS, files: VISIBLE_FILES, comments: [] })
  const root = s.root
  const headOid = s.headOid
  const baseDir = path.join(root, 'rec', 'base', 'aaaa111')
  const headDir = path.join(root, 'rec', 'head', 'bbbb222')
  mkNativeRec(baseDir, ['flat', 'rail'])
  mkNativeRec(headDir, ['flat', 'rail'])
  // #10515: the recorder (grindbaseline) stamps baseline.json {sha,...} into
  // the recording — the fixture does the same with the sandbox's real head.
  // The dir NAMES (aaaa111/bbbb222) are NOT the heads: fires stamp
  // baseline's sha (headOid), and the judge's boundary check has its other
  // side to compare against. Without this every --pr fire would stand down
  // (the fixture names carry no provable head).
  const baseline = (sha) => JSON.stringify({ sha, seconds: 42, bytes: 123456, port: 5173, runs: ['flat', 'rail'] })
  fs.writeFileSync(path.join(baseDir, 'baseline.json'), baseline(headOid))
  fs.writeFileSync(path.join(headDir, 'baseline.json'), baseline(headOid))
  ok(recordingCamSplit(baseDir) && recordingRuns(baseDir).join(',') === 'flat,rail', 'the fixture recordings carry the recorder\'s native layout (run-flat-judge … run-rail-game)')

  // #10515 unit: recordedHeadFor — baseline.json wins, then the seat's
  // head/<sha> path shape, then a full-sha dir name; anything else is ''.
  ok(recordedHeadFor(headDir) === headOid, 'recordedHeadFor: baseline.json\'s sha IS the recorded head — it beats the dir name (bbbb222)')
  ok(recordedHeadFor(baseDir) === headOid, 'recordedHeadFor: the before side carries the same recorded head')
  const rhRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-rechead-'))
  const rhPath = path.join(rhRoot, 'head', 'a1b2c3d')
  fs.mkdirSync(rhPath, { recursive: true })
  ok(recordedHeadFor(rhPath) === 'a1b2c3d', 'recordedHeadFor: no baseline.json -> the seat\'s .../head/<sha> path shape')
  const rh40 = path.join(rhRoot, 'anything', 'f'.repeat(40))
  fs.mkdirSync(rh40, { recursive: true })
  ok(recordedHeadFor(rh40) === 'f'.repeat(40), 'recordedHeadFor: no baseline.json -> a full-sha dir name')
  fs.writeFileSync(path.join(rhPath, 'baseline.json'), JSON.stringify({ sha: 'DEADBEEF' }))
  ok(recordedHeadFor(rhPath) === 'deadbeef', 'recordedHeadFor: baseline.json lowercases and beats the path shape')
  fs.writeFileSync(path.join(rhPath, 'baseline.json'), JSON.stringify({ sha: 'not-a-sha!' }))
  ok(recordedHeadFor(rhPath) === 'a1b2c3d', 'recordedHeadFor: an unparseable baseline sha falls back to the path shape')
  const rhNone = path.join(rhRoot, 'rec', 'somedir')
  fs.mkdirSync(rhNone, { recursive: true })
  ok(recordedHeadFor(rhNone) === '', 'recordedHeadFor: no baseline, no shape -> "" (a --pr fire stands down on it)')
  const rh7 = path.join(rhRoot, 'rec', 'zzz9999')
  fs.mkdirSync(rh7, { recursive: true })
  ok(recordedHeadFor(rh7) === '', 'recordedHeadFor: a 7-hex name OUTSIDE head/ is not a head — no shape, no baseline')
  fs.rmSync(rhRoot, { recursive: true, force: true })

  // The reference folder: clip + sheet (#7995 item 3) — two sheets, one clip, one work dir.
  const refDir = path.join(root, 'ref')
  fs.mkdirSync(refDir, { recursive: true })
  fs.writeFileSync(path.join(refDir, 'rail-grinds.png'), TINY_PNG)
  fs.writeFileSync(path.join(refDir, 'park-airs.png'), TINY_PNG)
  fs.writeFileSync(path.join(refDir, 'rail-grinds.mp4'), Buffer.from('not a real clip'))
  fs.mkdirSync(path.join(refDir, '_work'))
  ok(referenceSheets(refDir).length === 2, 'referenceSheets reads the sheets and ignores clips and dirs (#7995 item 3)')

  const storeRoot = path.join(root, 'store')
  fs.mkdirSync(storeRoot, { recursive: true })
  fs.writeFileSync(path.join(root, 'ghgraphql.json'), JSON.stringify({ data: { repository: { pullRequest: { closingIssuesReferences: { nodes: [{ number: 7970 }] } } } } }))
  const writeIssue = (runLine) => fs.writeFileSync(path.join(root, 'ghissue.json'), JSON.stringify({
    body: `Squad slice — the plaza\n\n<!-- squad-slice\nlane: c\nquality: park\narea: plaza${runLine ? `\nrun: ${runLine}` : ''}\n-->`,
  }))
  const postedFile = path.join(root, 'ghposted.txt')
  fs.writeFileSync(postedFile, '')
  const mock = await mockJudgeServer()
  const env = {
    ...s.env,
    CRITIC_URL: `http://127.0.0.1:${mock.port}`, CRITIC_KEY: 'mock', CRITIC_MODEL: 'mock-judge',
    FORGE_SQUAD_STORE: storeRoot,
    FAKE_GRAPHQL: path.join(root, 'ghgraphql.json'), FAKE_ISSUE: path.join(root, 'ghissue.json'), FAKE_POSTED: postedFile,
  }
  // Async spawn, NOT run()/spawnSync: the judge child talks back to the mock
  // server in THIS process (curl -> 127.0.0.1), and a blocking parent freezes
  // the server — the child hangs on -m 600 and the whole check times out.
  const judgeRun = (outName, extra, envOver = {}, dirs = {}) => new Promise((resolve) => {
    const cp = spawn('node', [path.join(SRC, 'scripts', 'critic.mjs'), 'judge', '--before', dirs.before || baseDir, '--after', dirs.after || headDir, '--target', 'park', '--out', path.join(root, outName), ...extra], { cwd: root, env: { ...process.env, ...env, ...envOver } })
    let stdout = ''
    let stderr = ''
    cp.stdout.on('data', (c) => { stdout += c })
    cp.stderr.on('data', (c) => { stderr += c })
    cp.on('close', (status) => resolve({ status, stdout, stderr }))
  })
  const readRec = (n) => { try { return JSON.parse(fs.readFileSync(path.join(root, n), 'utf8')) } catch { return null } }

  try {
    // 1. Native layout + the slice's run: line — judged, filed, posted.
    //    Under #8522 the mock's SAME-everywhere read PASSES (only a WORSE
    //    quality blocks), so this fire proves the relaxed bar end to end.
    writeIssue('rail')
    const r1 = await judgeRun('v1.json', ['--strictness', 'medium', '--reference', refDir, '--pr', '4242', '--post', '--store', 'grind-city'])
    const v1 = readRec('v1.json')
    if (!v1 && /chrome|browser|launch|boot/i.test(r1.stderr || '')) {
      say('  SKIP — no Chrome for the sheet stage (the launchChrome ladder failed); the offline legs still prove the machine')
      mock.server.close()
      fs.rmSync(s.root, { recursive: true, force: true })
      return
    }
    ok(!!v1, `the judge runs to a verdict on the recorder's native layout (exit ${r1.status}) — #7995 item 2: it crashed here before`)
    ok(v1 && Object.keys(v1.pairVerdicts || {}).length === QUALITIES.length, `all ${QUALITIES.length} qualities judged — the game-camera qualities included (their sheets were never composed before)`)
    ok(v1 && v1.run === 'rail', 'the slice\'s run: line judged on run "rail" alone (#7995 item 1)')
    ok(v1 && v1.strictness === 'medium' && !v1.lowWhy, 'a slice naming a run the recording carries keeps its strictness — no downgrade')
    ok(v1 && v1.verdict === 'PASS' && /NOTE: the named quality reads SAME/.test(v1.body || ''), '"same" on the target PASSES with the note attached — the mock reads SAME everywhere (#8522: the critic advises, it does not block)')
    ok(v1 && /NAMED: park — SAME on run "rail"/.test(v1.body || ''), 'the verdict states the named quality and its word (#8294, kept by #8522 — the ten verdicts can be counted)')
    ok(v1 && (v1.gaps || []).length === 3 && mock.state.gapImages === 3, `the gap call carried ours + every frozen sheet (${mock.state.gapImages} images) and named three gaps (#7995 item 3)`)
    ok(v1 && v1.headSha === headOid && v1.headSha !== 'bbbb222', 'the record is stamped at the RECORDED head — baseline.json\'s sha (the sandbox head), never the dir name bbbb222 nor a fire-time read (#10515)')

    // #13356: the squad exhibit set, end to end. A fire for a squad whose
    // config names its exhibit set (the REAL scripts/squads/contra.json — a
    // run-and-gun game: camera, momentum, look, effects) asks the judge ONLY
    // those qualities: no record entry exists for a category the game cannot
    // exhibit, the judge is never asked on one, and the named target (park —
    // outside the set) says so on the face of the verdict and passes with the
    // note (#8522). The mock's `asked` ledger is the proof: every question
    // text carries the quality's name, verbatim.
    mock.state.asked = []
    const rExhibit = await judgeRun('vexhibit.json', ['--strictness', 'low', '--store', 'contra'])
    const vExhibit = readRec('vexhibit.json')
    ok(!!vExhibit, `the exhibit-set fire runs to a verdict (exit ${rExhibit.status})`)
    ok(vExhibit && JSON.stringify(Object.keys(vExhibit.pairVerdicts || {}).sort()) === JSON.stringify(['camera', 'effects', 'look', 'momentum']), 'the record carries exactly the squad\'s exhibit set — no animation/board/park/tricks reads exist to block on')
    ok(vExhibit && JSON.stringify(Object.keys(vExhibit.absScores?.after || {}).sort()) === JSON.stringify(['camera', 'effects', 'look', 'momentum']), 'the absolute leg scored exactly the exhibit set too')
    ok(vExhibit && vExhibit.exhibit && vExhibit.exhibit.join() === 'camera,momentum,look,effects', 'the record carries the exhibit set beside the verdict (#13356)')
    ok(vExhibit && vExhibit.verdict === 'PASS', 'the mock reads SAME everywhere — nothing went down -> PASS')
    const askedNames = [...new Set(mock.state.asked)].sort()
    ok(askedNames.length > 0 && askedNames.every((q) => ['camera', 'speed and momentum', 'look', 'feedback effects'].includes(q)), `the judge was NEVER asked on a category the game cannot exhibit — asked: ${askedNames.join(', ')}`)
    ok(vExhibit && vExhibit.targetCant === true && /outside the squad's exhibit set/.test(vExhibit.body || ''), 'the named target (park) is outside the set — the verdict says so and passes with the note (#8522, #13356)')
    ok(/SQUAD EXHIBIT SET \(#13356\)/.test(vExhibit.body || '') && /never asked: animation \(skater animation\)/.test(vExhibit.body || ''), 'the verdict body states the routing on its face (#13356)')
    mock.state.asked = []

    // The store record + the marker — and the gate reading them back.
    const storeDir = path.join(storeRoot, 'grind-city', 'verdicts', headOid)
    const storeFiles = fs.existsSync(storeDir) ? fs.readdirSync(storeDir).filter((f) => /^verdict-.*\.json$/.test(f)) : []
    ok(storeFiles.length === 1, 'the verdict record is filed under <store>/grind-city/verdicts/<head>/ (#7995 item 5)')
    const postedBody = fs.readFileSync(postedFile, 'utf8')
    const mStore = /^store:\s*(\S+)/m.exec(postedBody)
    const mSha = /^sha256:\s*([0-9a-f]{64})/m.exec(postedBody)
    ok(!!mStore && !!mSha, 'the posted marker carries store: + sha256: lines')
    const mHead = /^head:\s*([0-9a-f]{7,40})/m.exec(postedBody)
    ok(!!mHead && mHead[1] === headOid, 'the posted marker carries the RECORDED head — the evidence\'s head, not a fire-time read (#10515)')
    const scoresLines = fs.readFileSync(path.join(storeRoot, 'grind-city', 'scores.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
    ok(scoresLines.length === 1 && scoresLines[0].head === headOid && scoresLines[0].pr === 4242, 'scores.jsonl carries the recorded head beside the PR — the ledger cannot drift from the stamp (#10515)')
    ok(!!(mStore && mSha && storeFiles.length === 1)
      && mSha[1] === createHash('sha256').update(fs.readFileSync(path.join(storeDir, storeFiles[0]))).digest('hex')
      && mStore[1] === `grind-city/verdicts/${headOid}/${storeFiles[0]}`,
      'the marker\'s hash matches the store record\'s bytes, path included')
    fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify([{ body: postedBody, createdAt: '2026-12-16T08:00:00Z', author_association: 'OWNER', user: { login: 'jalfern' } }]))
    // The gate must see the SAME store root the judge child filed under
    // (FORGE_SQUAD_STORE rides section D's local env, not s.env — otherwise
    // the gate reads an empty sandbox store and the PASS looks unverifiable).
    const g1 = run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, { ...s.env, FORGE_SQUAD_STORE: storeRoot })
    ok(g1.status === 0 && /may merge/.test(g1.stdout || ''), 'the gate parses the judge\'s own PASS marker, re-hashes the store record and allows the merge (the marker shape is gate-compatible end to end — under #8522 the mock\'s SAME-everywhere read is a PASS)')

    // 0. #8522 item 1: nothing is refused before a judge call anymore — a
    //    slice naming no run (or a run the recording does not carry, or no
    //    meta block at all) is JUDGED on the standard recorded runs at the
    //    low bar and the verdict carries the note. Every fire composes
    //    sheets now, so these legs need Chrome like test 1 does.
    const callsAt = mock.state.calls
    writeIssue('')
    const r3 = await judgeRun('v3.json', ['--strictness', 'medium', '--pr', '4242'])
    const v3 = readRec('v3.json')
    ok(v3 && v3.verdict === 'PASS' && /names no run/.test(v3.barNote || ''), 'a slice naming no run is JUDGED and passes — the missing run is a note, not a wall (#8522 item 1; #8294 refused it before any call)')
    ok(v3 && v3.strictness === 'low' && !v3.run && mock.state.calls > callsAt, 'the note fire is judged at LOW on the standard recorded runs — judge calls ARE spent (#8522)')
    ok(v3 && /a note, not a wall/.test(v3.body || '') && /NAMED: park — SAME/.test(v3.body || ''), 'the verdict carries the note and states the named quality (#8522)')
    // a hand-written slice carrying no meta block at all: judged the same way.
    fs.writeFileSync(path.join(root, 'ghissue.json'), JSON.stringify({ body: 'Squad slice — hand-written, no meta block\n' }))
    await judgeRun('v3b.json', ['--strictness', 'medium', '--pr', '4242'])
    const v3b = readRec('v3b.json')
    ok(v3b && v3b.verdict === 'PASS' && /no squad-slice meta block/.test(v3b.barNote || ''), 'a slice carrying no meta block is judged too — filing asks for the meta, the judge refuses nothing (#8522)')
    // a slice naming a run the recording does not carry: judged on the
    // standard runs, the note names the fix.
    writeIssue('flip')
    await judgeRun('v4.json', ['--strictness', 'medium', '--pr', '4242'])
    const v4 = readRec('v4.json')
    ok(v4 && v4.verdict === 'PASS' && /flip/.test(v4.barNote || '') && /re-record/.test(v4.barNote || ''), 'a named run the recording does not carry is judged on the standard runs with the fix named in the note (#8522)')

    // 2. A bug-labelled PR is judged at LOW whatever the slice says.
    fs.writeFileSync(s.env.FAKE_LABELS, JSON.stringify([{ name: 'squad:grind-city' }, { name: 'bug' }]))
    await judgeRun('v2.json', ['--strictness', 'medium', '--pr', '4242'])
    const v2 = readRec('v2.json')
    ok(v2 && v2.strictness === 'low' && /bug/i.test(v2.lowWhy || ''), 'a bug-labelled PR is judged at LOW — a fix is not a quality slice (#7995)')
    ok(v2 && /judged at LOW/.test(v2.body || ''), 'the verdict SAYS the downgrade out loud')
    fs.writeFileSync(s.env.FAKE_LABELS, JSON.stringify(SQUAD_LABELS))

    // 5. A manual --run the recording does not carry is a setup error, not a slice.
    const r5 = await judgeRun('v5.json', ['--strictness', 'medium', '--run', 'flip'])
    ok(r5.status === 2 && /re-record with --runs flip/.test(r5.stderr || ''), 'a manual --run the recording does not carry dies with the fix named (#7995)')

    // 5b. #10490 + #11925: a repeat fire on UNCHANGED evidence renders the
    //     SAME verdict from the evidence cache — zero new judge calls. This is
    //     the whole point of the cache: the judge is non-deterministic at temp
    //     0, so without it a re-fire re-rolls the dice and rotates the blocking
    //     quality (the 2026-12-23 d828743 fires: byte-identical sheets,
    //     [momentum] -> [look]; the 2026-12-27 3c32a3a fires hours apart:
    //     Chrome's rasterization wandered ~0.4% over byte-identical HTML, the
    //     byte-keyed cache missed on all 49 calls twice, [board] -> [park]).
    //     #11925 keys on each sheet's HTML pre-image — the renderer's input,
    //     a pure function of the recording — so the gauge is a pure function
    //     of the EVIDENCE: identical recordings in, identical verdict out, no
    //     re-roll, whatever Chrome made of the sheets.
    writeIssue('rail')
    const rA = await judgeRun('vA.json', ['--strictness', 'medium', '--reference', refDir, '--pr', '4242', '--store', 'grind-city'])
    const vA = readRec('vA.json')
    const callsAfterA = mock.state.calls
    const rB = await judgeRun('vB.json', ['--strictness', 'medium', '--reference', refDir, '--pr', '4242', '--store', 'grind-city'])
    const vB = readRec('vB.json')
    ok(!!vA && rA.status === 0, `the first fire renders (exit ${rA.status}) — baseline for the reuse proof${vA ? '' : ` [stderr: ${(rA.stderr || '').split('\n').filter(Boolean).slice(-6).join(' | ').slice(0, 500)}]`}`)
    ok(!!vB && vB.verdict === vA.verdict && vB.target === vA.target, 'the repeat fire on identical evidence renders the SAME verdict — no rotation (#10490/#11925)')
    ok(!!vB && vB.meta && vB.meta.cached > 0, `the repeat fire's answers came from the cache (meta.cached=${vB && vB.meta ? vB.meta.cached : '?'}) — the judgment is the prior fire's, earned then and reused now`)
    ok(mock.state.calls === callsAfterA, `the repeat fire spent ZERO judge calls (${mock.state.calls} before, ${mock.state.calls} after) — a cache hit is not a call`)
    ok(!!vB && /judge answers were reused from the evidence cache/.test(vB.body || ''), 'the verdict SAYS the answers were reused — Jon reads what the gauge did (#10490)')
    ok(fs.existsSync(path.join(storeRoot, 'grind-city', 'judge-cache')) && fs.readdirSync(path.join(storeRoot, 'grind-city', 'judge-cache')).some((f) => f.endsWith('.json')), 'the cache lives under <store>/<slug>/judge-cache/ and holds entries')

    // 6. #8462: the endpoint dies mid-fire — every call 500s (the 19:19Z
    //    window). The fire fails: exit 3, a local fireFailed record, NO
    //    marker posted, NO store record filed. The head stays re-kickable.
    //    CRITIC_JUDGE_CACHE=0 (#10490): a dead fire must stay dead — without
    //    the off-switch this fire would render from the cache entries the
    //    earlier fires in this sandbox filed, and the check would pass a
    //    verdict from stale answers instead of failing.
    const sick = await mockJudgeServer({ sick: true })
    try {
      const storeCount = () => (fs.existsSync(storeDir) ? fs.readdirSync(storeDir).filter((f) => /^verdict-.*\.json$/.test(f)).length : 0)
      const storesBefore = storeCount()
      const postedBefore = fs.readFileSync(postedFile, 'utf8').length
      const r6 = await judgeRun('v6.json', ['--strictness', 'medium', '--run', 'rail', '--pr', '4242', '--post', '--store', 'grind-city'], { CRITIC_URL: `http://127.0.0.1:${sick.port}`, CRITIC_JUDGE_CACHE: '0' })
      const v6 = readRec('v6.json')
      ok(r6.status === 3 && /JUDGE FIRE FAILED \(#8462\)/.test(r6.stderr || ''), 'a fire whose endpoint died mid-call exits 3 — it fails instead of rendering a verdict (#8462)')
      ok(v6 && v6.verdict === null && /zero successful judge calls/.test(v6.fireFailed || ''), 'the dead fire leaves a local fireFailed record with the call tally — never store-backed, never posted')
      ok(!fs.readFileSync(postedFile, 'utf8').slice(postedBefore).includes('CRITIC:'), 'no CRITIC marker posted for the dead fire (#8462: silence never gates)')
      ok(storeCount() === storesBefore, 'no store record filed for the dead fire — the seat can re-kick the same head')
    } finally { sick.server.close() }

    // 7. #8462 at the gate: an artifact-backed REJECT (store record proves
    //    zero successful calls) is dropped — the merge reads no-verdict
    //    (exit 2), not REJECT (exit 1). A tampered sha and a #8294 barReject
    //    record keep the conservative read: they still block.
    const writeGateRec = (file, rec) => {
      fs.mkdirSync(path.join(storeRoot, 'grind-city', 'verdicts', headOid), { recursive: true })
      const p = path.join(storeRoot, 'grind-city', 'verdicts', headOid, file)
      fs.writeFileSync(p, JSON.stringify(rec, null, 2))
      return createHash('sha256').update(fs.readFileSync(p)).digest('hex')
    }
    const gateMarker = (file, sha) => `CRITIC: REJECT (head ${headOid.slice(0, 7)})\nhead: ${headOid}\nstore: grind-city/verdicts/${headOid}/${file}\nsha256: ${sha}`
    const gateComments = (body) => fs.writeFileSync(s.env.FAKE_COMMENTS, JSON.stringify([{ body, createdAt: '2026-12-17T19:40:15Z', author_association: 'OWNER', user: { login: 'jalfern' } }]))
    // The gate must see the SAME store root the records were filed under —
    // FORGE_SQUAD_STORE rides section D's local env (the judge children),
    // not s.env; without it the gate falls back to $HOME/Dev/forge-squads
    // and reads an empty sandbox store (every marker then looks unverifiable).
    const gateRun = () => run('node', [path.join(s.lane, 'scripts', 'lib', 'criticgate.mjs')], s.lane, { ...s.env, FORGE_SQUAD_STORE: storeRoot })
    const artSha = writeGateRec('verdict-artifact.json', { stamp: 'fixture', verdict: 'REJECT', headSha: headOid, pr: 4242, barReject: null, meta: { calls: 33, secs: 0, promptTokens: 0, completionTokens: 0, errors: 33 } })
    gateComments(gateMarker('verdict-artifact.json', artSha))
    const gArt = gateRun()
    ok(gArt.status === 2 && /artifact|zero successful/i.test(gArt.stderr || ''), 'the gate drops an artifact-backed REJECT — exit 2 (no verdict), not exit 1 (#8462: silence never gates)')
    gateComments(gateMarker('verdict-artifact.json', 'a'.repeat(64)))
    const gTamper = gateRun()
    ok(gTamper.status === 1 && /BLOCKED/.test(gTamper.stderr || ''), 'a tampered-sha artifact marker keeps the conservative read — it still blocks (exit 1)')
    const barSha = writeGateRec('verdict-bar.json', { stamp: 'fixture', verdict: 'REJECT', headSha: headOid, pr: 4242, barReject: 'the slice names no run', meta: null })
    gateComments(gateMarker('verdict-bar.json', barSha))
    const gBar = gateRun()
    ok(gBar.status === 1 && /BLOCKED/.test(gBar.stderr || ''), 'a #8294 barReject REJECT still gates (exit 1) — it makes no calls BY LAW (#8462 exempts dead fires only)')

    // 8. #10515: the judge boundary. The seat recorded at H1; the builder
    //    pushed H2; the judge fires over the H1 evidence. The fire must
    //    STAND DOWN (exit 4 — nothing posted, nothing stored, nothing
    //    counted, no judge call spent) instead of stamping H2 on H1's
    //    judgment: the #10515 window (record d828743, push a28ae8a, fire
    //    over the old sides but stamp the new head) mislabeled a stale PASS
    //    that could merge the new head's code on the old head's judgment.
    //    The fixture's "old head" is the seed commit — the branch's parent.
    writeIssue('rail')
    const seedSha = git(['rev-parse', 'forge/testcritic~1'], s.plumb, s.env).stdout.trim()
    ok(seedSha && seedSha !== headOid, `the sandbox carries a second commit for the stale-head test (seed ${seedSha.slice(0, 7)} vs head ${headOid.slice(0, 7)})`)
    fs.writeFileSync(path.join(headDir, 'baseline.json'), baseline(seedSha))
    const callsBeforeStale = mock.state.calls
    const postedBeforeStale = fs.readFileSync(postedFile, 'utf8').length
    const storesBeforeStale = storeDir && fs.existsSync(storeDir) ? fs.readdirSync(storeDir).filter((f) => /^verdict-.*\.json$/.test(f)).length : 0
    const rS = await judgeRun('v-stale.json', ['--strictness', 'medium', '--run', 'rail', '--pr', '4242', '--post', '--store', 'grind-city'])
    const vS = readRec('v-stale.json')
    ok(rS.status === 4 && /STALE EVIDENCE \(#10515\)/.test(rS.stderr || ''), `a fire over evidence recorded at an older head stands down — exit 4, stderr names the move (#10515) [exit ${rS.status}]`)
    ok(vS && vS.verdict === null && /STALE EVIDENCE/.test(vS.fireFailed || '') && vS.headSha === seedSha && vS.liveHead === headOid, 'the stand-down leaves a local record: verdict null, the RECORDED head and the live head both named — never a verdict')
    ok(mock.state.calls === callsBeforeStale, `the stood-down fire spent ZERO judge calls (${mock.state.calls}) — no endpoint cost on stale evidence`)
    ok(!fs.readFileSync(postedFile, 'utf8').slice(postedBeforeStale).includes('CRITIC:'), 'no CRITIC marker posted for the stood-down fire — silence never gates')
    ok((fs.existsSync(storeDir) ? fs.readdirSync(storeDir).filter((f) => /^verdict-.*\.json$/.test(f)).length : 0) === storesBeforeStale, 'no store record filed under the live head for stale evidence — the seat re-records and re-fires')

    // 9. #10515: an UNPROVEN recorded head WITH --pr also stands down
    //    (exit 4). The fixture's headDir2 is rec/after2/bbbb222 — a 7-hex
    //    name OUTSIDE head/ with no baseline.json: no provable head. Its
    //    marker would say `head: unknown`, which SKIPS the gate's head
    //    check — an unproven-head PASS could ride through today; the
    //    fail-closed fire refuses instead.
    const baseDir2 = path.join(root, 'rec', 'base2', 'noshape')
    const headDir2 = path.join(root, 'rec', 'after2', 'bbbb222')
    mkNativeRec(baseDir2, ['flat', 'rail'])
    mkNativeRec(headDir2, ['flat', 'rail'])
    ok(recordedHeadFor(headDir2) === '', 'the no-shape fixture carries no provable head')
    const callsBeforeNoHead = mock.state.calls
    const postedBeforeNoHead = fs.readFileSync(postedFile, 'utf8').length
    const rU = await judgeRun('v-nohead.json', ['--strictness', 'medium', '--run', 'rail', '--pr', '4242', '--post', '--store', 'grind-city'], {}, { before: baseDir2, after: headDir2 })
    const vU = readRec('v-nohead.json')
    ok(rU.status === 4 && /NO RECORDED HEAD \(#10515\)/.test(rU.stderr || ''), `a --pr fire over evidence with no provable head stands down — exit 4 (#10515: head: unknown would skip the gate's head check) [exit ${rU.status}]`)
    ok(vU && vU.verdict === null && /NO RECORDED HEAD/.test(vU.fireFailed || '') && vU.headSha === null && vU.liveHead === headOid, 'the no-head stand-down leaves a local record: verdict null, no recorded head, the live head named')
    ok(mock.state.calls === callsBeforeNoHead, `the no-head stand-down spent ZERO judge calls (${mock.state.calls})`)
    ok(!fs.readFileSync(postedFile, 'utf8').slice(postedBeforeNoHead).includes('CRITIC:'), 'no CRITIC marker posted for the no-head fire')

    mock.server.close()
    fs.rmSync(s.root, { recursive: true, force: true })
  } catch (e) {
    mock.server.close()
    fs.rmSync(s.root, { recursive: true, force: true })
    ok(false, `section D errored: ${String(e.message).split('\n')[0].slice(0, 160)}`)
  }
}

// ------------------------------------------------------------ section E
// #8853: the cross-fire ledger — pure logic on fixture records, no endpoint
// and no Chrome (the sheet diff's unmeasurable paths are its only async part).
// The pins: a REJECT that repeats on substantially identical evidence trips
// the gauge-stuck finding (repeat OR rotated), changed or unmeasured evidence
// never trips, and the store read is fail-open.

async function sectionE() {
  say('')
  say('section E — the #8853 cross-fire ledger')

  // blockingSet: only side 'before' blocks (#8522's pass rule).
  const bs = blockingSet({ animation: { side: 'before' }, look: { side: 'before' }, board: { side: 'same' }, camera: { side: 'cant' }, park: { side: 'after' } })
  ok(bs.length === 2 && bs[0] === 'animation' && bs[1] === 'look', 'blockingSet: the qualities that read before, sorted')
  ok(blockingSet({}).length === 0 && blockingSet(null).length === 0, 'blockingSet: empty/null verdicts -> empty signature')

  // readPrVerdictHistory: fixture store — this PR's REJECTs + PASS, another
  // PR's REJECT, a fire failure, and an unparseable record; only the PR's
  // successful fires come back, oldest first, with their blocking signatures.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-ledger-'))
  const put = (head, file, rec) => {
    const d = path.join(root, 'grind-city', 'verdicts', head)
    fs.mkdirSync(d, { recursive: true })
    fs.writeFileSync(path.join(d, file), JSON.stringify(rec))
    return d
  }
  put('aaa111', 'verdict-2026-12-19T01-22.json', { stamp: '2026-12-19T01:22:00.000Z', verdict: 'REJECT', headSha: 'aaa111', pr: 4242, pairVerdicts: { animation: { side: 'before' } } })
  put('bbb222', 'verdict-2026-12-19T01-44.json', { stamp: '2026-12-19T01:44:00.000Z', verdict: 'REJECT', headSha: 'bbb222', pr: 4242, pairVerdicts: { animation: { side: 'before' }, look: { side: 'before' } } })
  put('ccc333', 'verdict-2026-12-19T02-00.json', { stamp: '2026-12-19T02:00:00.000Z', verdict: 'PASS', headSha: 'ccc333', pr: 4242, pairVerdicts: {} })
  put('ddd444', 'verdict-2026-12-19T03-00.json', { stamp: '2026-12-19T03:00:00.000Z', verdict: 'REJECT', headSha: 'ddd444', pr: 9999, pairVerdicts: { look: { side: 'before' } } })
  put('eee555', 'verdict-2026-12-19T04-00.json', { stamp: '2026-12-19T04:00:00.000Z', fireFailed: 'zero successful judge calls', verdict: null, headSha: 'eee555', pr: 4242 })
  const junkDir = path.join(root, 'grind-city', 'verdicts', 'fff666')
  fs.mkdirSync(junkDir, { recursive: true })
  fs.writeFileSync(path.join(junkDir, 'verdict-x.json'), '{ not json')
  const hist = readPrVerdictHistory(root, 'grind-city', 4242)
  ok(hist.length === 3, `readPrVerdictHistory: the PR's three successful fires come back (got ${hist.length}) — other PRs, fire failures and junk excluded`)
  ok(hist[0].stamp < hist[1].stamp && hist[1].stamp < hist[2].stamp, 'readPrVerdictHistory: oldest first')
  ok(hist[0].blocking.join(',') === 'animation' && hist[1].blocking.join(',') === 'animation,look', 'readPrVerdictHistory: each fire carries its blocking signature')
  ok(hist[2].verdict === 'PASS', 'readPrVerdictHistory: the PASS rides the history (it is not a prior reject)')
  ok(readPrVerdictHistory(root, 'no-such-squad', 4242).length === 0, 'readPrVerdictHistory: absent store -> empty history (fail-open)')

  // stuckAssess — the trip rule on fixtures.
  ok(stuckAssess({ history: hist, currentBlocking: [], sheetIdentical: true }).state === 'pass-or-cant', 'stuckAssess: no blocking signature -> not a reject, no assessment')
  ok(stuckAssess({ history: [], currentBlocking: ['look'], sheetIdentical: true }).state === 'fresh', 'stuckAssess: first REJECT in the store -> fresh, judged on its own')
  ok(stuckAssess({ history: hist.filter((h) => h.verdict === 'PASS'), currentBlocking: ['look'], sheetIdentical: true }).state === 'fresh', 'stuckAssess: a prior PASS is not a prior reject -> fresh')
  const reset = stuckAssess({ history: hist, currentBlocking: ['look'], sheetIdentical: false })
  ok(reset.state === 'fresh' && /materially changed/.test(reset.note || ''), 'stuckAssess: evidence materially changed -> ledger resets, fresh judgment')
  const unmeasured = stuckAssess({ history: hist, currentBlocking: ['look'], sheetIdentical: null })
  ok(unmeasured.state === 'fresh' && /fail-open/.test(unmeasured.note || ''), 'stuckAssess: unmeasured materiality never trips (fail-open; the gate keeps its conservative read)')
  const rep = stuckAssess({ history: hist, currentBlocking: ['animation'], sheetIdentical: true })
  ok(rep.state === 'stuck' && rep.trip === true && rep.repeat.join(',') === 'animation' && rep.rotated.length === 0, 'stuckAssess: same quality twice on identical evidence -> stuck, repeat')
  const rot = stuckAssess({ history: hist, currentBlocking: ['effects'], sheetIdentical: true })
  ok(rot.state === 'stuck' && rot.trip === true && rot.repeat.length === 0 && rot.rotated.join(',') === 'effects', 'stuckAssess: a rotated quality on identical evidence -> stuck too (#8747: five fires, five signatures)')
  const lastReject = hist.filter((h) => h.verdict === 'REJECT').pop()
  ok(rep.priorHead === lastReject.head && rep.priorStamp === lastReject.stamp, 'stuckAssess: the trip names the prior REJECT it repeats (a later PASS does not hide it)')

  // sheetDiffPct — the unmeasurable paths only (no Chrome in the check):
  // a missing sheet, and a dimension mismatch (the layout moved = material).
  const png = (w, h) => { const b = Buffer.alloc(24); b.write('\x89PNG\r\n\x1a\n', 0, 'latin1'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b }
  const pA = path.join(root, 'a.png'), pC = path.join(root, 'c.png')
  fs.writeFileSync(pA, png(480, 270))
  fs.writeFileSync(pC, png(960, 540))
  const missing = await sheetDiffPct(pA, path.join(root, 'nope.png'))
  ok(missing === null, 'sheetDiffPct: a missing sheet -> null (unmeasured, never trips)')
  const moved = await sheetDiffPct(pA, pC)
  ok(moved === 100, 'sheetDiffPct: a dimension mismatch is a material change (100%), no Chrome needed')

  // #9707: ledgerSheetPairs — the materiality measurement is the FULL evidence
  // pair: for every camera the blocked qualities ride on, the before AND the
  // after sheet (the ledger's first shape measured the after side only: a
  // fire whose before side moved while its after side did not would trip
  // stuck on a pair that actually changed).
  const pairRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'criticcheck-ledgerpairs-'))
  const putSheet = (dir, name) => { const d = path.join(pairRoot, dir); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, name), 'x') }
  for (const side of ['cur', 'prev']) {
    for (const f of ['judging-before-abs.png', 'judging-after-abs.png', 'game-before-abs.png', 'game-after-abs.png']) putSheet(side, f)
  }
  // effects rides the judging camera, look the game camera — both sides of both.
  const lp = ledgerSheetPairs(path.join(pairRoot, 'cur'), path.join(pairRoot, 'prev'), ['effects', 'look'])
  ok(lp.length === 4, `ledgerSheetPairs: both sides of both blocked cameras are measured (effects->judging, look->game): ${lp.length} pairs`)
  ok(lp.every(([c, p]) => c.startsWith(path.join(pairRoot, 'cur')) && p.startsWith(path.join(pairRoot, 'prev'))), 'ledgerSheetPairs: the current fire is the left leg, the prior fire the right')
  ok(lp.some(([c]) => /judging-before-abs\.png$/.test(c)) && lp.some(([c]) => /game-before-abs\.png$/.test(c)), 'ledgerSheetPairs: the BEFORE side is measured too — a moved before side resets the ledger (#9707)')
  // Per-side sheet fallback: no abs sheet on the current side -> the first
  // worded sheet present on BOTH sides pairs instead.
  fs.rmSync(path.join(pairRoot, 'cur', 'judging-before-abs.png'))
  putSheet('cur', 'judging-before-NORTH.png')
  putSheet('prev', 'judging-before-NORTH.png')
  const lp2 = ledgerSheetPairs(path.join(pairRoot, 'cur'), path.join(pairRoot, 'prev'), ['effects'])
  ok(lp2.length === 2 && lp2.some(([c, p]) => /judging-before-NORTH\.png$/.test(c) && /judging-before-NORTH\.png$/.test(p)), 'ledgerSheetPairs: no abs sheet on one side -> the worded sheet pairs instead')
  // A side missing everywhere falls back to the other side — never invents a
  // pair (today's after-only behavior).
  fs.rmSync(path.join(pairRoot, 'cur', 'judging-before-NORTH.png'))
  const lp3 = ledgerSheetPairs(path.join(pairRoot, 'cur'), path.join(pairRoot, 'prev'), ['effects'])
  ok(lp3.length === 1 && /judging-after-abs\.png$/.test(lp3[0][0]), 'ledgerSheetPairs: before sheets missing on the current side -> the after-only pair, never invented')
  fs.rmSync(pairRoot, { recursive: true, force: true })

  fs.rmSync(root, { recursive: true, force: true })
}

// ------------------------------------------------------------ main

sectionA()
sectionB()
await sectionC()
await sectionD()
await sectionE()

say('')
say(`criticcheck: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)