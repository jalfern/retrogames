#!/usr/bin/env node
// critic.mjs — the #7781 critic step, as a command a lane runs.
//
//   scripts/critic.mjs judge --before <rec-dir> --after <rec-dir>
//                            [--target "skater animation"] [--strictness low|medium|high]
//                            [--run <id>] [--route-changed] [--reference <ref-dir>]
//                            [--pr <n>] [--post] [--store <squad-slug>]
//                            [--out <json>] [--provider omlx]
//                            [--only animation,board] [--runs 4]
//
// #7995's pass law + #8522's relaxed bar, mechanical: with --pr the judge
// reads the closing slice issue's meta block and the PR's labels. A `run:`
// line (or --run) names the run that shows the slice's change and the judge
// composes its sheets from THAT run only. #8522 (Jon, 2026-12-17 — "that
// rule is clearly too strict. Relax it."): the critic advises more than it
// blocks — a slice passes unless something a player sees got WORSE (a
// quality reads below its before recording); BETTER, SAME and "can't tell"
// PASS with the critic's note attached, and BETTER/SAME/WORSE is still
// recorded on every verdict. A slice naming no run — or a run the recording
// does not carry — is JUDGED on the standard recorded runs at the low bar
// with a note; nothing is refused before a judge call anymore. A `bug`-labelled
// PR keeps the #7995 low bar ("a fix is not a quality slice"); an unreadable
// slice body stays a fail-open low. Every verdict states the named quality:
// `NAMED: <quality> — BETTER | SAME | WORSE | CAN'T TELL`. The marker the gate
// reads is store-backed: judge files the verdict record under
// $FORGE_SQUAD_STORE/<slug>/verdicts/<head>/ FIRST, then posts a marker
// carrying its path + sha256, and criticgate re-hashes the file at merge
// time — a hand-written CRITIC: PASS comment can no longer open a merge.
//
//   scripts/critic.mjs score --sheets a.png,b.png,c.png
//                            [--quality "skater animation"] [--calls 3]
//
//   scripts/critic.mjs evidence --pr <n> --store <squad-slug> [--timeout <s>]
//
// #8342/#8459 — the automated-evidence writer. For a slice whose meta names
// `evidence: automated` + `check: <npm alias>` (the DOM-UI class — menus, pad
// faces, lobby — the canvas pair-leg cannot see), it runs that check from the
// PR branch's clean worktree at the PR's head, files the store record under
// $FORGE_SQUAD_STORE/<slug>/evidence/<head>/ and posts the EVIDENCE marker
// the gate re-hashes and verifies against THIS PR, THIS head and the named
// check. The automated record IS the judgment on such slices — the seat does
// not run the visual leg on them.
//
// `judge` is the critic step of #7781: for each quality in the rubric it asks
// the judge model (a fresh stateless call, no tools — the engine in
// scripts/lib/critic.mjs owns the recipe #7554 measured) to compare the
// before/after contact sheets, runs each pair four times with the order
// swapped (#9707: two runs per order — the agreement rule takes a strict
// majority across all of them, so one confabulated read no longer blocks),
// scores each sheet absolutely
// against its rubric line (the SCORES lines of the brief's format, and the
// whole judgement for `--route-changed` pairs), applies the squad's strictness
// pass rule, names the gaps when a reference is on file, and prints the
// verdict in the format of docs/forge/critic-brief.md. `--post` puts the
// verdict on the PR with the CRITIC marker the merge gate reads
// (scripts/lib/criticgate.mjs, inside scripts/forge-merge.sh). `--store
// <squad-slug>` files the verdict where the squad keeps its record (#7941):
// the verdict JSON + sheets land in $FORGE_SQUAD_STORE/<slug>/verdicts/<head>/
// (default root ~/Dev/forge-squads) and one scores.jsonl line is appended —
// seconds, tokens, machine, model included, so the seat reports its cost.
// A third trusted CRITIC: REJECT posted on the PR notes the count on the
// slice's closing issue — and NOTHING else: #8522 item 3, rejections never
// park work on Jon. No `waiting-jon`, no question; the lane takes another
// slice and the PR stays open with the verdicts on it. A REJECT whose store
// record proves zero successful judge calls is an artifact and never counts
// (#8462).
//
// Exit codes: 0 pass — 1 reject — 2 setup/usage — 3 judge-fire failure
// (#8462: the endpoint produced zero successful calls; nothing posted, no
// record filed, nothing counted — the seat re-kicks when it answers) — 4
// stale evidence (#10515: the PR head moved between the seat's recording and
// this fire, or the evidence carries no recorded head and --pr was given;
// nothing posted, no record filed, nothing counted, no judge call spent —
// re-record BOTH sides on the current head and re-fire).
//
// #10515: the verdict is stamped at the head the EVIDENCE was recorded at —
// baseline.json's sha (grindbaseline writes it) or the seat's `head/<sha>`
// path — never at the live headRefOid read at fire time. With --pr the fire
// stands down (exit 4) when the live head has moved since the recording: a
// judgment on old evidence must never wear a new head's name, or a stale
// PASS merges the new head's code on the old head's judgment.
//
// `score` is #7511's open leg, run once and reported: three shipped sheets,
// 1–5 on one quality, in fresh calls each — the spread tracked against the
// reference. The pass rule does not use these numbers.
//
// Recording dirs: <dir>/frames (judging camera) and <dir>/frames-game (game
// camera) — the shape scripts/grindbaseline.mjs (#7780) records; the
// recorder's NATIVE layout (<dir>/run-<id>-judge/ + run-<id>-game/) is
// accepted directly (#7941); a flat dir of PNGs also works (single camera:
// every quality judges from it, and the verdict says the cameras were not
// split). Reference dir: reference sheets (PNGs), pulled per the squad
// config — never committed (the repo is public).
//
// The judge endpoint: provider `omlx` by default (the local machine's oMLX —
// #7781 asks for M5 Studio preference), CRITIC_URL/CRITIC_KEY/CRITIC_MODEL
// override. The key is read from opencode.json and never logged.

import { writeFileSync, mkdirSync, readdirSync, existsSync, readFileSync, copyFileSync, appendFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  QUALITIES, RUBRIC, pairQuestion, absoluteQuestion, pairCallParts, parseVerdict, parseScore,
  normalizeRun, runPairVerdict, applyPassRule, applyAbsoluteRule, applyLegCoherence,
  resolveEndpoint, judgeCall, buildSheet, recordingFrames, recordingRuns, recordingCamSplit, recordedHeadFor,
  simTracesIdentical, referenceSheets, formatVerdict, squadExhibitKeys,
  blockingSet, readPrVerdictHistory, sheetDiffPctMulti, stuckAssess, SHEET_STUCK_DIFF_PCT, ledgerSheetPairs,
  markerLine, postComment, pool,
} from './lib/critic.mjs'
import { zeroCallRecord } from './lib/zerocall.mjs'
import { evidenceStoreRel, fileEvidenceRecord, evidenceMarker } from './lib/evidence.mjs'
import { judgeCacheKey, makeJudgeCache, judgeCacheEnabled } from './lib/judgecache.mjs'
import { parseSliceMeta } from './lib/squadplan.mjs'
import { scrub } from './lib/scrub.mjs'

const argv = process.argv.slice(2)
const cmd = argv[0]
const rest = argv.slice(1)
const arg = (name, dflt) => { const i = rest.indexOf(`--${name}`); return i >= 0 && rest[i + 1] !== undefined ? rest[i + 1] : dflt }
const has = (name) => rest.includes(`--${name}`)
const die = (m) => { console.error(`critic: ${m}`); process.exit(2) }

const OUT_DIR = '/tmp/forge/critic'

// ---------------------------------------------------------------- judge

async function judge() {
  const beforeDir = arg('before'), afterDir = arg('after')
  if (!beforeDir || !afterDir) die('judge needs --before <rec-dir> and --after <rec-dir>')
  for (const d of [beforeDir, afterDir]) if (!existsSync(d)) die(`recording dir not found: ${d}`)
  const target = arg('target', 'skater animation')
  const strictnessGiven = arg('strictness', 'medium')
  if (!['low', 'medium', 'high'].includes(strictnessGiven)) die('--strictness must be low|medium|high')
  const runArg = arg('run', '')
  const routeChanged = has('route-changed')
  const refDir = arg('reference', '')
  const pr = arg('pr', '')
  // #13356: the store slug is read here (the exhibit-set routing below needs
  // it before the first judge call); storeRoot + the judge cache still form
  // with it further down, next to the cache comment.
  const slug = arg('store', '')
  const runs = Math.max(2, +arg('runs', 4))
  const only = arg('only', '').split(',').map((s) => s.trim()).filter(Boolean)
  let quals = QUALITIES.filter((q) => !only.length || only.includes(q.key) || only.includes(q.name))
  if (!quals.length) die(`--only matched no quality (${only.join(', ')})`)

  // #7995 item 1: with --pr the judge reads the slice itself — the PR's
  // labels (a `bug` PR is judged at LOW: a fix is not a quality slice) and
  // the closing slice issue's meta block (its `run:` line names the run that
  // shows the change; the critic then judges ON that run). GraphQL
  // closingIssuesReferences is criticseat's own honest source. Fail-open: an
  // unreadable PR context never changes the verdict's shape — it just cannot
  // downgrade, and the verdict says the slice was unread.
  // #10515: liveHead is the PR's head RIGHT NOW (fire time) — it is the
  // boundary check's other side, never the stamp. The stamp is the head the
  // EVIDENCE was recorded at (recordedHead, below).
  let liveHead = ''
  let prLabels = []
  let sliceMeta = null
  let sliceFound = false
  let sliceRead = false
  if (pr) {
    try {
      const repo = process.env.REPO || 'jalfern/retrogames'
      const v = JSON.parse(execFileSync('gh', ['pr', 'view', String(pr), '--json', 'headRefOid,labels'], { encoding: 'utf8' }))
      liveHead = String(v.headRefOid || '').trim()
      prLabels = (v.labels || []).map((l) => String(l.name || l).toLowerCase())
      const [owner, name] = repo.split('/')
      const q = 'query($owner:String!,$name:String!,$num:Int!){repository(owner:$owner,name:$name){pullRequest(number:$num){closingIssuesReferences(first:10){nodes{number}}}}}'
      const res = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${q}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `num=${pr}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }))
      const issues = res?.data?.repository?.pullRequest?.closingIssuesReferences?.nodes || []
      if (issues.length) {
        sliceFound = true
        const body = execFileSync('gh', ['api', `repos/${repo}/issues/${issues[0].number}`, '--jq', '.body'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
        sliceMeta = parseSliceMeta(body)
        sliceRead = true
      }
    } catch (e) {
      console.error(`critic: PR context unread (${String(e.message).split('\n')[0].slice(0, 120)}) — strictness as given, no downgrade (#7995)`)
    }
  }

  // #13356: the squad exhibit set — the qualities this squad's game can
  // exhibit. The engine's eight are the brief's GRIND CITY rubric; a squad
  // whose game has no skater, board, park or tricks is not asked on them (the
  // #13220 lesson: category noise reads WORSE and blocks a slice whose named
  // quality passed). The set rides the squad config; --store's slug routes,
  // the PR's `squad:<slug>` label routes a fire filed without --store. No
  // config / no field = the standard eight judge exactly as before (fail-
  // closed); a malformed config throws — the fire fails loudly, nothing is
  // posted, stored or merged (an ambiguous set never guesses).
  const exhibitSlug = slug || (prLabels.find((l) => l.startsWith('squad:')) || '').slice('squad:'.length)
  let exhibited = null
  try {
    exhibited = squadExhibitKeys(exhibitSlug)
  } catch (e) {
    die(String(e.message))
  }
  if (exhibited) {
    const skipped = quals.filter((q) => !exhibited.includes(q.key))
    quals = quals.filter((q) => exhibited.includes(q.key))
    if (!quals.length) die(`--only (${only.join(', ')}) intersects the squad exhibit set (${exhibited.join(', ')}) on nothing — nothing left to judge`)
    if (skipped.length) console.error(`critic: squad exhibit set #13356 — not judging ${skipped.map((q) => q.key).join(', ')}; the squad config "${exhibitSlug}" names ${exhibited.join(', ')} as what this game can exhibit`)
  }

  // The run this slice is judged on: --run overrides the slice's `run:` line.
  const runId = runArg || (sliceMeta && sliceMeta.run) || ''
  const runsBefore = runId ? recordingRuns(beforeDir) : []
  const runsAfter = runId ? recordingRuns(afterDir) : []
  const runBoth = !!(runId && runsBefore.includes(runId) && runsAfter.includes(runId))

  // #7995's strictness law + #8522's relaxed bar, mechanical — the verdict SAYS which:
  //   a bug-labelled PR is always judged at low (a fix is not a quality slice);
  //   #8522 item 1: a slice naming a run the recording does not carry — or
  //     naming no run at all (or carrying no meta block) — is NOT refused: it
  //     is judged on the standard recorded runs at the low bar and the
  //     verdict carries the note. Filing still asks for a quality and a run;
  //     a missing one is a note, not a wall;
  //   an unreadable slice body is gh trouble, not the slice's fault ->
  //     fail-open at low, the verdict says so, the next kick re-reads it.
  // Manual runs (no --pr) keep the strictness they were given; a manual
  // --run that the recording does not carry is a setup error, not a slice.
  let strictness = strictnessGiven
  let lowWhy = ''
  let barNote = ''
  if (pr && prLabels.includes('bug')) {
    strictness = 'low'
    lowWhy = 'a bug-labelled PR — a fix is not a quality slice (#7995)'
  } else if (runId && !runBoth && runArg && !pr) {
    die(`run "${runArg}" is not in the recording (before: ${runsBefore.join(', ') || '—'}, after: ${runsAfter.join(', ') || '—'}) — re-record with --runs ${runArg}`)
  } else if (runId && !runBoth) {
    barNote = `the slice names run "${runId}" but the recording does not carry it on both sides (before: ${runsBefore.join(', ') || '—'}, after: ${runsAfter.join(', ') || '—'}) — judged on the standard recorded runs instead; re-record both sides with --runs ${runId} to show the named run`
    strictness = 'low'
    lowWhy = lowWhy || 'the named run is not in the recording — the standard recorded runs judge instead (#8522)'
  } else if (pr && !runId && sliceFound) {
    if (sliceRead) {
      barNote = sliceMeta
        ? 'the slice names no run that shows its change — judged on the standard recorded runs; filing still asks for a run (re-file naming the recorded run that shows the change), but a missing one is a note, not a wall'
        : 'the slice carries no squad-slice meta block — judged on the standard recorded runs; the director files it with quality + run, but nothing is refused at the judge'
      strictness = 'low'
      lowWhy = lowWhy || 'no run named — the standard recorded runs judge at the low bar (#8522)'
    } else {
      strictness = 'low'
      lowWhy = 'the slice body is unread (gh trouble) — fail-open at the low bar (#7995); the next kick re-reads it'
    }
  }
  const filterRun = runBoth ? runId : ''

  // #10515: the judge boundary. The evidence in --before/--after was recorded
  // at a head of its own — grindbaseline stamps baseline.json {sha,...} into
  // the recording, and the seat's dirs carry the sha as .../head/<sha>. The
  // verdict is stamped at THAT head (recordedHead), never at the live
  // headRefOid read at fire time: the #10515 window (record at H1, the
  // builder pushes H2, the judge fires over the H1 evidence but stamps H2)
  // mislabels the judgment — a stale PASS would merge H2's code on H1's
  // judgment, and the gate's record-vs-live check was circular while the
  // record's head WAS the live read. So: stamp the recorded head everywhere,
  // and with --pr stand down (exit 4 — nothing posted, nothing stored,
  // nothing counted, no judge call spent) when the PR head has moved since
  // the recording or the evidence carries no provable head at all. Fail-open
  // stays where it always was: an unreadable PR (no liveHead) never changes
  // the verdict's shape — the gate re-checks marker head vs live head at
  // merge time, so a mislabel cannot ride through anyway.
  const recordedHead = recordedHeadFor(afterDir)
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const standDown = (why) => {
    mkdirSync(OUT_DIR, { recursive: true })
    const staleOut = arg('out', join(OUT_DIR, `verdict-${stamp}.json`))
    writeFileSync(staleOut, scrub(JSON.stringify({
      stamp, verdict: null, fireFailed: why,
      target, strictness, strictnessGiven, run: filterRun || null, routeChanged,
      exhibit: exhibited || null,
      headSha: recordedHead || null, liveHead: liveHead || null, pr: pr || null,
      callMeta: { calls: 0, errors: 0, cached: 0, secs: 0, promptTokens: 0, completionTokens: 0 },
    }, null, 2)))
    console.error(`critic: ${why} Nothing was posted, stored or counted — the seat re-records on the current head and re-fires. Record: ${staleOut}`)
    process.exit(4)
  }
  if (pr && liveHead) {
    if (!recordedHead) {
      standDown(`NO RECORDED HEAD (#10515) — the after recording (${afterDir}) carries no recorded head (no baseline.json, no head/<sha> path): the judge cannot prove which head this evidence is on, and stamping the live head is the #10515 bug. Re-record with scripts/grindbaseline.mjs (it writes baseline.json) or under a .../head/<sha> path, then re-fire.`)
    }
    const lh = liveHead.toLowerCase()
    const rh = recordedHead.toLowerCase()
    if (lh !== rh && !lh.startsWith(rh) && !rh.startsWith(lh)) {
      standDown(`STALE EVIDENCE (#10515) — the recording was made at head ${rh.slice(0, 7)} but PR #${pr} is now at ${lh.slice(0, 7)}: the head moved between the seat's recording and this fire. A verdict stamped at a head its evidence was not recorded on is a mislabel — re-record BOTH sides on the current head (node scripts/grindbaseline.mjs) and re-fire.`)
    }
  }

  const ep = await resolveEndpoint(arg('provider', 'omlx'))
  console.error(`critic: judge ${ep.model} on ${ep.machine} via ${ep.base} — ${quals.length} qualities, strictness ${strictness}${strictness !== strictnessGiven ? ` (given ${strictnessGiven}, downgraded: ${lowWhy})` : ''}${routeChanged ? ', route-changed (absolute only)' : ''}${filterRun ? `, run "${filterRun}"` : ''}${barNote ? ` — NOTE: ${barNote}` : ''}`)

  mkdirSync(OUT_DIR, { recursive: true })
  const sheetDir = join(OUT_DIR, `sheets-${stamp}`)
  mkdirSync(sheetDir, { recursive: true })

  // #8522: nothing is refused before a judge call anymore — a slice naming
  // no run (or a run the recording does not carry) is judged on the standard
  // recorded runs at the low bar with the note on the verdict, so the
  // judging stages always run and the record always carries judge meta.
  let camSplit = false
  const pairVerdicts = {}
  const pairRuns = {}
  const absScores = { before: {}, after: {} }
  let gaps = []
  const sheets = {} // hoisted: the gap call below reads the judging sheet from it
  const sheetSha = {} // hoisted: #11925 — the gap call reads the pre-image shas too
  const callMeta = { calls: 0, secs: 0, promptTokens: 0, completionTokens: 0, errors: 0, cached: 0 }
  const note = (r) => { callMeta.calls++; callMeta.secs = +(callMeta.secs + r.secs).toFixed(1); callMeta.promptTokens += r.promptTokens || 0; callMeta.completionTokens += r.completionTokens || 0; if (r.error) callMeta.errors++ }

  // #10490 + #11925: the evidence-keyed judge-answer cache. The judge is
  // non-deterministic at temp 0 (continuous batching), so a re-fire on
  // unchanged evidence re-rolls the dice and rotates the blocking quality —
  // #8853's ledger DETECTS the rotation (CRITIC-STUCK) but cannot remove its
  // cause. This cache removes the cause. #11925 cured its first hole: the key
  // rides the evidence — each sheet's HTML pre-image sha (buildSheet's
  // htmlSha: frames + word + geometry, a pure function of the recording),
  // NOT the screenshot bytes. Chrome's rasterization wanders across fires
  // (~0.4% of tile pixels on byte-identical HTML, under the ledger's 1%
  // materiality threshold), so a cache keyed on the rendered PNG missed on
  // every fire hours apart — 49 calls, 0 hits, twice on 3c32a3a — while the
  // gauge rotated [board] -> [park]. The HTML pre-image is stable exactly
  // when the evidence is: same recording + same call shape -> same key ->
  // the SAME answers back — the same majority, the same verdict, no re-roll.
  // A fire whose recording MOVED composes different HTML, misses, and is
  // judged fresh — the cache and the ledger's materiality test agree on what
  // "changed" is. A hit is not a judge call (no tokens, no seconds, counted
  // in meta.cached); errors are never cached. Fail-open: no --store (or
  // CRITIC_JUDGE_CACHE=0) -> judge fresh, exactly as before.
  // (slug is read at the top of judge() — the #13356 exhibit-set routing
  // needs it before the first judge call.)
  const storeRoot = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')
  const cache = judgeCacheEnabled(slug) ? makeJudgeCache(storeRoot, slug) : null
  const cacheGet = (parts, meta, evidence) => {
    if (!cache) return null
    const hit = cache.get(judgeCacheKey(parts, meta, evidence))
    if (!hit) return null
    callMeta.cached++
    return { text: hit.text, secs: 0, promptTokens: 0, completionTokens: 0, error: null, cached: true }
  }
  const cacheSet = (parts, meta, evidence, res) => {
    if (!cache || res.error || typeof res.text !== 'string' || !res.text) return
    cache.set(judgeCacheKey(parts, meta, evidence), { text: res.text, secs: res.secs, promptTokens: res.promptTokens, completionTokens: res.completionTokens })
  }

  {
  // Frames per camera per side. A missing game camera falls back to the
  // judging frames and the verdict says the cameras were not split.
  // #7995 item 2: the recorder's native layout counts as split — grind-
  // baseline writes run-<id>-judge/ + run-<id>-game/ dirs, not a frames-game
  // subdir; the old literal test read a native recording as single-camera,
  // skipped the game camera and then died composing sheets for the game
  // qualities (camera, park, momentum, look).
  camSplit = recordingCamSplit(beforeDir) || recordingCamSplit(afterDir)
  const frames = {}
  for (const cam of ['judging', 'game']) {
    if (cam === 'game' && !camSplit) continue
    frames[cam] = {
      before: recordingFrames(beforeDir, cam, filterRun),
      after: recordingFrames(afterDir, cam, filterRun),
    }
    if (!frames[cam].before.length || !frames[cam].after.length) die(`no frames for camera "${cam}"${filterRun ? ` on run "${filterRun}"` : ''} (before: ${frames[cam].before.length}, after: ${frames[cam].after.length}) — record both sides with --runs ${filterRun || 'flat,rail,flip,ramp,line,bar'}`)
  }
  if (!frames.judging) die('no judging-camera frames')
  if (!camSplit) {
    // #13148: the fallback the note at the end of every single-camera verdict
    // has always promised — implemented. A judge-only recorder (contrabaseline
    // #13022: "Contra has no second lens") carries no game camera; the
    // game-camera qualities (camera, park, momentum, look) judge from the
    // judging frames. Before this the pair/absolute legs read
    // sheets['game|…'] — undefined — and crashed inside the pool.
    frames.game = frames.judging
  }

  // Sheets: per camera per side, the two comparison words plus one neutral
  // sheet for the absolute leg (a stray NORTH on a single-sheet score would
  // re-import the pair framing #7554 buried). `sheets` is the hoisted map —
  // the gap call below (outside this guard) reads the judging sheet from it.
  // `sheetSha` rides the #11925 evidence key: each sheet's HTML pre-image sha
  // (the renderer's input, stable across fires) beside its rendered path.
  const jobs = []
  for (const cam of Object.keys(frames)) {
    for (const side of ['before', 'after']) {
      for (const word of ['NORTH', 'SOUTH', '']) {
        const key = `${cam}|${side}|${word}`
        const out = join(sheetDir, `${cam}-${side}-${word || 'abs'}.png`)
        jobs.push(buildSheet({ frames: frames[cam][side], word, out }).then((s) => { sheets[key] = s.path; sheetSha[key] = s.htmlSha }))
      }
    }
  }
  await Promise.all(jobs)
  console.error(`critic: ${jobs.length} sheets composed in ${sheetDir}`)

  // #10593: evidence-level identity. The pair leg judges these exact sheets;
  // when every sheet of a camera is identical across the two sides, the judge
  // saw the same evidence on every call and a directional pair-leg name is
  // unrepresentable on ANY quality (the 6a936b5 lesson: a "camera went DOWN"
  // REJECT on zero pixel difference). Two legs, one convention: the byte leg
  // is the fast path (a re-fire on the same recording dirs is byte-identical);
  // the pixel leg is the real test — captures are NEVER byte-identical across
  // sessions (grindbaselinecheck's own words: "capture residual 12/12 frames
  // differ across sessions — mean 0% … sheet differs"), so on a fresh
  // recording the byte leg alone is dead and a confabulated before/after
  // blocks (#11149's fire: pixel-identical sheets, the judge named a black
  // shape, an airplane and birds that are in neither image, and camera/park/
  // look REJECTed). The pixel leg reads sheetDiffPctMulti — the ledger's own
  // materiality machinery (#8853/#10490: one convention for cache, ledger and
  // override; the 12/channel tolerance is the encoding-noise band, a dimension
  // mismatch is 100, unmeasurable is null). Honest skip: a missing sheet, an
  // unmeasurable pair or any pixel difference -> false, never assumed.
  const evidenceIdentical = {}
  const evidenceMode = {}
  const pixPairs = []
  const pixCam = []
  for (const cam of Object.keys(frames)) {
    const paths = ['NORTH', 'SOUTH', 'abs'].flatMap((word) => [sheets[`${cam}|before|${word}`], sheets[`${cam}|after|${word}`]])
    const present = paths.every((p) => typeof p === 'string' && existsSync(p))
    let byteId = present
    if (present) {
      for (let i = 0; i < paths.length; i += 2) {
        try { if (!readFileSync(paths[i]).equals(readFileSync(paths[i + 1]))) { byteId = false; break } } catch { byteId = false; break }
      }
    }
    evidenceIdentical[cam] = byteId
    evidenceMode[cam] = byteId ? 'byte-identical' : null
    if (!byteId && present) for (let i = 0; i < paths.length; i += 2) { pixPairs.push([paths[i], paths[i + 1]]); pixCam.push(cam) }
  }
  if (pixPairs.length) {
    const pcts = await sheetDiffPctMulti(pixPairs)
    const byCam = {}
    pcts.forEach((p, k) => { (byCam[pixCam[k]] = byCam[pixCam[k]] || []).push(p) })
    for (const cam of Object.keys(byCam)) {
      const pixelId = byCam[cam].length === 3 && byCam[cam].every((p) => p === 0)
      evidenceIdentical[cam] = pixelId
      evidenceMode[cam] = pixelId ? 'pixel-identical' : 'differ'
    }
  }
  console.error(`critic: evidence #10593 — ${Object.keys(evidenceIdentical).map((c) => `${c} ${evidenceMode[c] || 'differ'}`).join(', ') || 'no cameras'}`)

  // Pair leg (#7554's recipe): per quality, `runs` calls — the order swaps
  // every run (run 0: NORTH=before, SOUTH=after; run 1 inverted; …). Both
  // sheets go in ONE call, named by the word printed on them. The agreement
  // rule (#9707) reads ALL of them: a strict majority must name the same
  // physical side, so one confabulated read no longer blocks.
  if (!routeChanged) {
    // #8828: byte-identical-sim detection. The sim trace is a pure function of
    // (sim, seed, pads) — frames can still differ (presentation-only slice),
    // but for the sim-bound qualities (effects, momentum) an identical trace
    // means an identical result, so a side letter there reads `same`. No
    // comparable trace.json pairs -> no override (honest skip, never assumed).
    const sim = simTracesIdentical(beforeDir, afterDir, filterRun)
    console.error(sim.compared
      ? `critic: sim traces #8828 — ${sim.identical ? `byte-identical (${sim.compared} pairs)` : `differ (${sim.compared} pairs)`}`
      : 'critic: sim traces #8828 — no comparable trace.json pairs; sim-identity override skipped')
    const pairJobs = []
    for (const q of quals) {
      const cam = q.camera
      const sBeforeN = sheets[`${cam}|before|NORTH`], sBeforeS = sheets[`${cam}|before|SOUTH`]
      const sAfterN = sheets[`${cam}|after|NORTH`], sAfterS = sheets[`${cam}|after|SOUTH`]
      for (let r = 0; r < runs; r++) {
        // run r even: NORTH=before SOUTH=after; odd: swapped (the order
        // swap #7554's agreement rule requires). The agreement rule reads
        // every run (#9707: strict majority across the N swapped runs);
        // runs>2 keeps alternating, and each run informs the verdict.
        const [nPath, sPath] = r % 2 === 0 ? [sBeforeN, sAfterS] : [sAfterN, sBeforeS]
        // #11925: the same sheets by KEY — the evidence array is parallel to
        // the call's image parts (NORTH first, then SOUTH), each entry the
        // sheet's HTML pre-image sha.
        const [nKey, sKey] = r % 2 === 0 ? [`${cam}|before|NORTH`, `${cam}|after|SOUTH`] : [`${cam}|after|NORTH`, `${cam}|before|SOUTH`]
        const order = r % 2 === 0 ? ['before', 'after'] : ['after', 'before']
        pairJobs.push({ q, r, order, nPath, sPath, nKey, sKey })
      }
    }
    const results = await pool(pairJobs, 3, async (j) => {
      const parts = pairCallParts({ nPath: j.nPath, sPath: j.sPath, quality: j.q.name })
      // #10490/#11925: identical evidence -> identical answers, keyed on the
      // HTML pre-images (the renderer's input), not the screenshot bytes —
      // Chrome's rasterization wanders across fires and must not move the
      // gauge. The run index keeps the swapped runs distinct (runs 0/2 share
      // an order but are separate samples — collapsing them would weaken the
      // #9707 majority to a 2-group agreement).
      const evidence = [sheetSha[j.nKey], sheetSha[j.sKey]]
      const hit = cacheGet(parts, { quality: j.q.key, run: j.r, leg: 'pair' }, evidence)
      if (hit) return { ...j, ...hit, answer: parseVerdict(hit.text) }
      const res = await judgeCall({ ep, parts })
      note(res)
      cacheSet(parts, { quality: j.q.key, run: j.r, leg: 'pair' }, evidence, res)
      return { ...j, ...res, answer: parseVerdict(res.text) }
    })
    for (const q of quals) {
      const mine = results.filter((x) => x.q.key === q.key).sort((a, b) => a.r - b.r)
      const allRuns = mine.map((x) => ({ answer: x.answer, order: x.order, text: x.text }))
      const v = runPairVerdict(allRuns, { simIdentical: sim.identical, qualityKey: q.key, evidenceIdentical: evidenceIdentical[q.camera] })
      pairVerdicts[q.key] = v.note ? { side: v.side, note: v.note } : { side: v.side }
      pairRuns[q.key] = mine.map((x) => ({ run: x.r, order: x.order, answer: x.answer, secs: x.secs, promptTokens: x.promptTokens, cached: !!x.cached, text: (x.text || x.error || '').slice(0, 400) }))
      console.error(`critic: ${q.key} -> ${v.side} (${mine.map((x) => x.answer).join('/')})${v.note ? ` — ${v.note}` : ''}`)
    }
  }

  // Absolute leg: one fresh call per sheet per quality (SCORE: N against the
  // rubric line). Fills the brief's SCORES lines, and IS the whole judgement
  // for route-changed pairs.
  const absJobs = []
  for (const q of quals) {
    for (const side of ['before', 'after']) {
      absJobs.push({ q, side, key: `${q.camera}|${side}|`, path: sheets[`${q.camera}|${side}|`] })
    }
  }
  const absResults = await pool(absJobs, 3, async (j) => {
    const parts = [
      { type: 'image_url', image_url: { url: `data:image/png;base64,${readB64(j.path)}` } },
      { type: 'text', text: absoluteQuestion(j.q.name) },
    ]
    // #11925: the evidence is the sheet's HTML pre-image sha, not the rendered
    // bytes — the same recording replays the same score whatever Chrome made.
    const evidence = [sheetSha[j.key]]
    const hit = cacheGet(parts, { quality: j.q.key, side: j.side, leg: 'abs' }, evidence)
    if (hit) return { ...j, ...hit, score: parseScore(hit.text) }
    const res = await judgeCall({ ep, parts, maxTokens: 600 })
    note(res)
    cacheSet(parts, { quality: j.q.key, side: j.side, leg: 'abs' }, evidence, res)
    return { ...j, ...res, score: parseScore(res.text) }
  })
  for (const r of absResults) {
    absScores[r.side][r.q.key] = r.score
    console.error(`critic: abs ${r.q.key} ${r.side} -> ${r.score ?? 'cant'} (${r.secs}s)`)
  }
  } // end judging block (#8522: it always runs — nothing is refused before a judge call)

  // #11246: cross-leg coherence — a blocking pair read ('before', the only
  // side that blocks, #8522) that the SAME fire's absolute leg directly
  // contradicts (the quality scored higher on after) is unproven, not worse.
  // The downgrade happens here, on the pair verdicts — applyPassRule still
  // never reads absScores (#7995 item 6 stands; the pair leg decides). The
  // raw pair read rides the record (rawSide) and the run texts stay in
  // pairRuns: the contradiction is shown, never hidden. Route-changed pairs
  // are judged on the absolute leg alone — nothing to contradict, skip.
  if (!routeChanged) {
    const downgraded = applyLegCoherence(pairVerdicts, absScores)
    for (const q of downgraded) {
      console.error(`critic: ${q} -> same — pair read contradicted by the absolute leg on the same fire (#11246)`)
    }
  }

  // Pass rule (#8522: blocks ONLY on a quality that went WORSE).
  // #13356: the exhibit set rides along — a quality the squad's game cannot
  // exhibit never blocks, even if a read for it somehow rides the record.
  let rule
  if (routeChanged) {
    rule = applyAbsoluteRule({ absScores, target, strictness, exhibited })
  } else {
    rule = applyPassRule({ pairVerdicts, absScores, target, strictness, exhibited })
  }
  const targetKey = QUALITIES.find((q) => q.name === target || q.key === target)?.key || target
  // #8522: the target reading "can't tell" no longer sends anything to Jon —
  // it passes with the critic's note attached. The record keeps a `cantToJon`
  // alias of the field so the trend readers keep their shape.
  const targetCant = !routeChanged && (!pairVerdicts[targetKey] || pairVerdicts[targetKey].side === 'cant')
  const verdict = rule.pass ? 'PASS' : 'REJECT'

  // Gaps (#7781 item 6): ours vs the reference, biggest first, with the
  // burned-in time. No reference on file -> the verdict says so; the critic
  // lane pulls the reference per the squad config (never committed — public).
  // #7995 item 3: the frozen set is clip + sheet — one 4x3 contact sheet per
  // frozen clip (studio-infra, 2026-12-15) — and the gap step reads the
  // SHEETS: ours against ALL of them in the one call, so the three gaps are
  // named against the frozen set, not against whichever sheet sorted first.
  if (refDir && existsSync(refDir)) {
    const refSheets = referenceSheets(refDir)
    if (refSheets.length) {
      const ours = sheets[`judging|after|`]
      const parts = [
        { type: 'text', text: 'OURS:' },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${readB64(ours)}` } },
        { type: 'text', text: `REFERENCE (the frozen sheets, ${refSheets.length} on file):` },
        ...refSheets.map((f) => ({ type: 'image_url', image_url: { url: `data:image/png;base64,${readB64(f)}` } })),
        { type: 'text', text: 'Same run, ours and the reference sheets. Name the three biggest gaps between ours and the reference, biggest first. For each gap one line: what you see in ours, what you see in the reference, and the burned-in time (m:ss.cc) where it shows. Score how good it is, never how alike it looks.' },
      ]
      // #11925: evidence parallel to the image parts — ours by its HTML
      // pre-image sha (renderer-independent), the frozen reference sheets by
      // their own bytes (stable inputs: studio-infra composes them once).
      const evidence = [sheetSha[`judging|after|`], ...refSheets.map((f) => createHash('sha256').update(readFileSync(f)).digest('hex'))]
      const hit = cacheGet(parts, { leg: 'gaps' }, evidence)
      const res = hit || await judgeCall({ ep, parts, maxTokens: 500 })
      if (!hit) { note(res); cacheSet(parts, { leg: 'gaps' }, evidence, res) }
      gaps = (res.text || '').split('\n').map((l) => l.trim()).filter((l) => /^\d+[.)]/.test(l)).slice(0, 3)
      if (!gaps.length && res.text) gaps = [res.text.split('\n').slice(0, 3).join(' ')]
    }
  }

  // #8347: the endpoint object carries the provider's API key — only the
  // judge metadata (model/machine/base + call counts) may ride into the
  // verdict record and the PR comment. The key stays in `ep`, in memory.
  const { key: _epKey, ...epSafe } = ep
  const meta = { ...epSafe, ...callMeta, machine: epSafe.machine }
  let body = scrub(formatVerdict({ verdict, pairVerdicts, absScores, target, strictness, routeChanged, gaps, meta, targetCant, lowWhy, run: filterRun, barNote, reasons: rule.reasons, exhibit: exhibited || null }))
  if (!camSplit) body += '\n\nnote: single-camera recording — the game-camera qualities judged from the judging camera (the recorder #7780 splits them).'
  // #10490: a fire that reused cached answers says so IN the verdict — the
  // record and the PR comment both carry it, so Jon reads what the gauge did
  // without digging the meta. Same principle as #8294: the verdict states it.
  // #11925: the note names the evidence (recordings + call shape, keyed on
  // each sheet's HTML pre-image) — not "byte-identical sheets", which the
  // renderer's rasterization wander makes a lie hours apart.
  if (callMeta.cached > 0) body += `\n\nnote: ${callMeta.cached} judge answers were reused from the evidence cache (#10490/#11925) — the evidence is identical to a prior fire's (the recordings and the call shape; the key rides each sheet's HTML pre-image, not Chrome's render of it), so the verdict is that fire's, not a re-roll. The gauge does not rotate on unchanged evidence; a fire whose recording MOVED misses the cache and is judged fresh.`

  // #7995 item 5: the store record is filed FIRST and hashed, and the marker
  // carries the record's path + sha256 — the gate re-reads the file under
  // $FORGE_SQUAD_STORE and re-hashes it, so a hand-written comment (every
  // lane posts as the same account, on the same machine) can never open a
  // merge on its own. The stored record's body stays marker-free (a hash of
  // the file cannot live inside the file); the posted comment is marker +
  // body. Fail-open as before: a filing trouble never changes the exit code —
  // it just leaves the marker un-backed, and the gate says so at merge time.
  // #10490: slug + storeRoot are defined above the judging block (the cache
  // needs them before the first judge call); `out` stays here.
  const out = arg('out', join(OUT_DIR, `verdict-${stamp}.json`))
  // #8462: a fire whose endpoint produced ZERO successful judge calls rendered
  // no judgment — it fails the fire HERE: no verdict marker, no store record,
  // no reject count, exit 3. The seat's fire died on infrastructure (the
  // 19:19Z window: every call `fetch failed` / HTTP 500), and a REJECT it
  // posted would cost the slice a reject count it did not earn and strand it
  // on an artifact. The next warden tick re-kicks the same head. The failure
  // leaves a local record only — nothing store-backed, nothing posted,
  // nothing counted. (#8294's barReject exemption is gone: #8522 made every
  // fire judge — there is no by-law zero-call verdict anymore.)
  // #8462 (refined by #10490): a fire that rendered NO judgment fails HERE —
  // no verdict marker, no store record, no reject count, exit 3. A judgment is
  // rendered by a successful judge call OR by a cache hit: the evidence was
  // judged on a prior fire, so the answers are real (earned then, reused now —
  // the verdict a cached fire posts is the prior fire's, not an artifact).
  // Zero successful calls AND zero cache hits = the endpoint died and nothing
  // was cached: the fire failed on infrastructure. (#8462's original bar —
  // "zero successful judge calls" — is the cached===0 case.)
  const rendered = callMeta.calls - callMeta.errors + callMeta.cached
  if (rendered <= 0) {
    const { key: _fk, ...epFailSafe } = ep || {}
    const failRec = {
      stamp, verdict: null, fireFailed: `zero successful judge calls (${callMeta.calls} made, ${callMeta.errors} errored, ${callMeta.cached} cached)`,
      target, strictness, strictnessGiven, run: filterRun || null, routeChanged,
      exhibit: exhibited || null,
      headSha: recordedHead || null, liveHead: liveHead || null, pr: pr || null, callMeta,
      ep: ep ? { model: epFailSafe.model, machine: epFailSafe.machine, base: epFailSafe.base } : null,
    }
    writeFileSync(out, scrub(JSON.stringify(failRec, null, 2)))
    console.error(`critic: JUDGE FIRE FAILED (#8462) — ${callMeta.calls} calls, ${callMeta.errors} errors, ${callMeta.cached} cache hits, ZERO successful judge calls and nothing cached${ep ? ` on ${ep.base}` : ''}. No judgment was rendered: no marker posted, no store record filed, no reject counted. Re-fire when the endpoint answers — the seat can re-kick the same head. Record: ${out}`)
    process.exit(3)
  }
  // #8853: the cross-fire ledger. A REJECT that repeats on substantially
  // identical evidence is a stuck gauge, not a second degradation — the
  // verdict stays REJECT and the merge gate keeps blocking (untouched), but
  // the fire says CRITIC-STUCK: do not re-record on this evidence, take
  // another slice (#8522 item 3). The materiality measurement is the
  // "material reason to expect a different outcome" test: unchanged evidence
  // refuses the spin, changed evidence resets the ledger and the fresh
  // judgment stands alone. Fail-open: an unreadable store or an unmeasured
  // sheet never trips — the gate's conservative read stands.
  let ledger = null
  if (verdict === 'REJECT' && pr && slug) {
    try {
      const history = readPrVerdictHistory(storeRoot, slug, pr)
      const currentBlocking = blockingSet(pairVerdicts)
      let sheetIdentical = null
      let diffPct = null
      const prior = history.filter((h) => h.verdict === 'REJECT' && h.blocking.length)
      const lastPrior = prior.length ? prior[prior.length - 1] : null
      if (lastPrior) {
        // Materiality across the FULL evidence pair the REJECT rode on
        // (#9707): the before AND after sheets of every camera the blocked
        // qualities use (the judging camera for animation/board/tricks/
        // effects, the game camera for camera/park/look/momentum). Per
        // camera per side the abs sheet (no word band) when both fires carry
        // it, else the first worded sheet on both sides (ledgerSheetPairs).
        // ALL pairs must measure identical for the ledger to hold — one
        // unmeasured pair keeps the fire fail-open (never a trip).
        const pairs = ledgerSheetPairs(sheetDir, lastPrior.dir, currentBlocking)
        if (pairs.length) {
          const diffs = await sheetDiffPctMulti(pairs)
          const measured = diffs.filter((d) => d != null)
          diffPct = measured.length ? Math.max(...measured) : null
          sheetIdentical = pairs.length && measured.length === pairs.length && measured.every((d) => d <= SHEET_STUCK_DIFF_PCT)
        }
      }
      ledger = stuckAssess({ history, currentBlocking, sheetIdentical })
      ledger.sheetDiffPct = diffPct
      ledger.thresholdPct = SHEET_STUCK_DIFF_PCT
      if (ledger.state === 'stuck') {
        console.error(`critic: CRITIC-STUCK (#8853) — this REJECT repeats on substantially identical evidence (sheet diff ${diffPct ?? '?'}% ≤ ${SHEET_STUCK_DIFF_PCT}%; prior fire ${ledger.priorStamp} at ${(ledger.priorHead || '').slice(0, 7)} blocked [${ledger.priorBlocking.join(', ')}], this one blocks [${currentBlocking.join(', ')}]). ${ledger.note}. Do NOT re-record or re-fire on this evidence: the verdict stays REJECT and the merge stays blocked, the slice parks on a critic-health issue and the lane takes another slice (#8522 item 3).`)
      }
    } catch (e) {
      console.error(`critic: ledger read failed (${String(e.message).split('\n')[0]}) — the verdict stands, no stuck assessment (#8853 fail-open)`)
      ledger = null
    }
  }
  const record = {
    stamp, verdict, target, strictness, strictnessGiven, run: filterRun || null, lowWhy: lowWhy || null, barNote: barNote || null,
    routeChanged, targetCant, cantToJon: targetCant,
    exhibit: exhibited || null,
    pairVerdicts, pairRuns, absScores, gaps, meta, headSha: recordedHead || null, liveHead: liveHead || null, pr: pr || null,
    criticLedger: ledger,
    body,
  }
  // #8347: defense in depth — even with the key stripped from meta and the
  // transport moved off argv, nothing token-shaped leaves in the record.
  writeFileSync(out, scrub(JSON.stringify(record, null, 2)))

  let storeRel = ''
  let sha256 = ''
  if (slug) {
    try {
      const dir = join(storeRoot, slug, 'verdicts', recordedHead || 'no-head')
      mkdirSync(dir, { recursive: true })
      const storeFile = `verdict-${stamp}.json`
      copyFileSync(out, join(dir, storeFile))
      for (const f of readdirSync(sheetDir)) if (/\.png$/i.test(f)) copyFileSync(join(sheetDir, f), join(dir, f))
      appendFileSync(join(storeRoot, slug, 'scores.jsonl'), JSON.stringify({
        stamp, pr: pr ? Number(pr) : null, head: recordedHead || null, verdict, target, strictness,
        run: filterRun || null, lowWhy: lowWhy || null, barNote: barNote || null,
        routeChanged, targetCant, cantToJon: targetCant, exhibit: exhibited || null,
        calls: callMeta.calls, secs: callMeta.secs,
        promptTokens: callMeta.promptTokens, completionTokens: callMeta.completionTokens,
        machine: ep?.machine ?? null, model: ep?.model ?? null,
        // #8853: critic failures tracked separately from slice quality —
        // `stuck` counts gauge failures on unchanged evidence apart from
        // plain rejections; the measured sheet diff rides along.
        stuck: ledger?.state === 'stuck' ? true : undefined,
        sheetDiffPct: ledger?.sheetDiffPct ?? null,
      }) + '\n')
      storeRel = `${slug}/verdicts/${recordedHead || 'no-head'}/${storeFile}`
      sha256 = createHash('sha256').update(readFileSync(join(dir, storeFile))).digest('hex')
      console.error(`critic: stored under ${dir} — ${slug}/scores.jsonl updated`)
    } catch (e) {
      console.error(`critic: --store failed (${String(e.message).split('\n')[0]}) — the verdict stands, the record is not filed`)
    }
  }

  const stuckNote = ledger?.state === 'stuck'
    ? `\n\nCRITIC-STUCK (#8853): this REJECT repeats on substantially identical evidence — sheet diff ${ledger.sheetDiffPct ?? 'unmeasured'}% against the ${ledger.thresholdPct}% threshold; the prior fire (${ledger.priorStamp}, head ${(ledger.priorHead || '?').slice(0, 7)}) blocked [${(ledger.priorBlocking || []).join(', ')}], this one blocks [${blockingSet(pairVerdicts).join(', ')}]. ${ledger.note}. The judge's blocking letter on unchanged evidence is noise, not a second degradation: do NOT re-record or re-fire on this evidence. The verdict stays REJECT and the merge stays blocked (the gate is untouched); the slice parks on the critic-health issue this fire files, and the lane takes another slice (#8522 item 3).`
    : ''
  // #10490: the cache note rides in `body` (appended above) — it is part of
  // what the fire did, so the record AND the posted comment both carry it.
  const posted = pr && has('post') ? markerLine(verdict, recordedHead, storeRel, sha256) + '\n\n' + body + stuckNote : null
  console.log('')
  console.log(posted ? markerLine(verdict, recordedHead, storeRel, sha256) : '')
  console.log(body)
  console.log('')
  console.error(`critic: verdict ${verdict} — ${callMeta.calls} calls, ${callMeta.cached} cache hits, ${callMeta.secs}s, ${callMeta.promptTokens} prompt tokens on ${ep.machine}; record: ${out}`)
  if (posted) {
    if (!sha256) console.error('critic: WARNING — no store record behind this marker: the merge gate refuses a PASS that is not store-backed (#7995); re-run with --store <slug>')
    postComment({ pr, body: posted })
    console.error(`critic: verdict posted on PR #${pr} (the merge gate reads the marker and re-hashes the store record)`)
  }

  // #8853: critic failures tracked separately from slice quality — a stuck
  // gauge files (or appends to) ONE critic-health issue per PR, carrying the
  // ledger: heads, blocking sets, the measured sheet diff. This is the
  // instrument's repair ticket, not a question and not a park on Jon: the
  // slice itself follows #8522 item 3 (the lane takes another slice). Fail-open
  // like the third-reject note: a filing trouble never changes the exit code.
  if (posted && ledger?.state === 'stuck') {
    try {
      const repo = process.env.REPO || 'jalfern/retrogames'
      const title = `critic gauge stuck on ${slug || 'squad'} PR #${pr} — repeat REJECT on unchanged evidence`
      const ledgerLines = [
        `CRITIC-STUCK on PR #${pr} (head ${(recordedHead || '?').slice(0, 7)}, target "${target}", store ${slug || '<none>'}).`,
        '',
        `${ledger.note}.`,
        `Sheet diff vs the prior fire: ${ledger.sheetDiffPct ?? 'unmeasured'}% (threshold ${ledger.thresholdPct}%).`,
        `Prior fire: ${ledger.priorStamp} at head ${(ledger.priorHead || '?').slice(0, 7)}, blocked [${(ledger.priorBlocking || []).join(', ')}].`,
        `This fire: ${stamp}, blocked [${blockingSet(pairVerdicts).join(', ')}].`,
        '',
        'The merge gate is untouched — the REJECT still blocks. The lane takes another slice (#8522 item 3); this issue tracks the INSTRUMENT: the pair leg rotates its blocking quality across near-identical sheets (#8853: #8747 five fires, five signatures; #9385 two fires at one head; #9410 three fires).',
      ].join('\n')
      let existing = []
      try {
        existing = JSON.parse(execFileSync('gh', ['issue', 'list', '--repo', repo, '--label', 'critic-health', '--state', 'open', '--limit', '100', '--json', 'number,title'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }))
      } catch { existing = [] }
      const hit = existing.find((i) => i.title === title)
      if (hit) {
        execFileSync('gh', ['issue', 'comment', String(hit.number), '--repo', repo, '--body-file', '-'], { input: ledgerLines, encoding: 'utf8' })
        console.error(`critic: stuck ledger appended to critic-health issue #${hit.number}`)
      } else {
        try { execFileSync('gh', ['label', 'create', 'critic-health', '--repo', repo, 'color', 'e11111', '--description', 'critic instrument failures, tracked apart from slice quality (#8853)'], { encoding: 'utf8', stdio: 'ignore' }) } catch { /* exists */ }
        const url = execFileSync('gh', ['issue', 'create', '--repo', repo, '--title', title, '--body-file', '-', '--label', 'critic-health'], { input: ledgerLines, encoding: 'utf8' }).trim()
        console.error(`critic: stuck ledger filed as critic-health issue — ${url}`)
      }
    } catch (e) {
      console.error(`critic: critic-health issue failed (${String(e.message).split('\n')[0].slice(0, 120)}) — the verdict stands`)
    }
  }

  // Third-reject note (#8522 item 3, replacing #7781 item 8 / #7941's
  // escalation): a trusted CRITIC: REJECT posted here is counted on the PR;
  // at three the count is noted on the slice's closing issue(s) — and
  // NOTHING else. Rejections never park work on Jon: no `waiting-jon`, no
  // question. The lane takes another slice and the PR stays open with the
  // verdicts on it; the gate still blocks a merge on a REJECT itself.
  // Fail-open like the store: a note trouble never changes the exit code.
  if (posted && verdict === 'REJECT') {
    try {
      const repo = process.env.REPO || 'jalfern/retrogames'
      const comments = JSON.parse(execFileSync('gh', ['api', `repos/${repo}/issues/${pr}/comments`, '--jq', '[.[] | {body, author_association}]'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
      const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])
      // #8462: a REJECT whose store record proves ZERO successful judge calls
      // is an infrastructure artifact, not a judgment — it never counts
      // toward the three-reject note. Unverifiable markers keep counting
      // (the conservative read; only a sha256-verified zero-call record is
      // proven an artifact).
      const countRoot = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')
      const rejects = comments.filter((c) => {
        if (!TRUSTED.has((c.author_association || '').toUpperCase())) return false
        if (!/^\s*CRITIC:\s*REJECT\b/i.test(c.body || '')) return false
        const st = /^store:\s*(\S+)/im.exec(c.body || '')
        const sh = /^sha256:\s*([0-9a-f]{64})/im.exec(c.body || '')
        return !zeroCallRecord(countRoot, st ? st[1] : '', sh ? sh[1] : '')
      }).length
      if (rejects >= 3) {
        const [owner, name] = repo.split('/')
        const q = 'query($owner:String!,$name:String!,$num:Int!){repository(owner:$owner,name:$name){pullRequest(number:$num){closingIssuesReferences(first:10){nodes{number}}}}}'
        const res = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${q}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `num=${pr}`], { encoding: 'utf8' }))
        const issues = res?.data?.repository?.pullRequest?.closingIssuesReferences?.nodes || []
        const note = [
          'CRITIC SEAT: three trusted `CRITIC: REJECT` verdicts on this slice — it is not moving at this bar.',
          '',
          `PR #${pr} (head ${recordedHead.slice(0, 7) || 'unknown'}), target "${target}", strictness ${strictness}.`,
          `The sheets and the verdict record live under ${storeRoot}/${slug || '<squad>'}/verdicts/${recordedHead || 'no-head'}/.`,
          '',
          'Per #8522 item 3 nothing parks on Jon: the lane takes another slice and the PR stays open with these verdicts. No `waiting-jon`, no question — Jon is asked only for taste, never to referee the gate.',
        ].join('\n')
        for (const it of issues) {
          try { execFileSync('gh', ['issue', 'comment', String(it.number), '--body-file', '-'], { input: note, encoding: 'utf8' }) } catch { /* noted below */ }
          console.error(`critic: third reject — issue #${it.number} noted (no waiting-jon: #8522 item 3)`)
        }
        if (!issues.length) console.error('critic: third reject — no closing issue found on the PR; nothing to note (the gate still blocks the merge)')
      }
    } catch (e) {
      console.error(`critic: third-reject note failed (${String(e.message).split('\n')[0]}) — the gate still blocks the merge`)
    }
  }

  if (targetCant && rule.pass) console.error("critic: CAN'T TELL on the target — it passes with this note (#8522: the critic advises, does not block)")
  process.exit(rule.pass ? 0 : 1)
}

function readB64(p) {
  return readFileSync(p).toString('base64')
}

// ---------------------------------------------------------------- score
// #7511's open leg: three shipped sheets, 1–5 on one quality, fresh calls
// each — the spread tracked against the reference. Run once, reported.

async function score() {
  const sheetList = arg('sheets', '')
  if (!sheetList) die('score needs --sheets a.png,b.png,c.png')
  const sheets = sheetList.split(',').map((s) => s.trim()).filter(Boolean)
  for (const s of sheets) if (!existsSync(s)) die(`sheet not found: ${s}`)
  const quality = arg('quality', 'skater animation')
  if (!RUBRIC[quality]) die(`unknown quality "${quality}"`)
  const calls = Math.max(1, +arg('calls', 3))
  const ep = await resolveEndpoint(arg('provider', 'omlx'))
  console.error(`critic: score ${sheets.length} sheets x ${calls} fresh calls on "${quality}" — ${ep.model} on ${ep.machine}`)

  const jobs = []
  for (const s of sheets) for (let c = 0; c < calls; c++) jobs.push({ s, c })
  const meta = { calls: 0, secs: 0, promptTokens: 0, completionTokens: 0 }
  const results = await pool(jobs, 3, async (j) => {
    const parts = [
      { type: 'image_url', image_url: { url: `data:image/png;base64,${readB64(j.s)}` } },
      { type: 'text', text: absoluteQuestion(quality) },
    ]
    const res = await judgeCall({ ep, parts, maxTokens: 600 })
    meta.calls++; meta.secs = +(meta.secs + res.secs).toFixed(1); meta.promptTokens += res.promptTokens || 0; meta.completionTokens += res.completionTokens || 0
    return { ...j, ...res, score: parseScore(res.text) }
  })
  const bySheet = sheets.map((s) => {
    const scores = results.filter((r) => r.s === s).map((r) => r.score).filter((x) => x != null)
    const spread = scores.length ? Math.max(...scores) - Math.min(...scores) : null
    return { sheet: s, scores, spread }
  })
  const all = results.map((r) => r.score).filter((x) => x != null)
  const report = {
    quality, calls, machine: ep.machine, model: ep.model, meta,
    perSheet: bySheet,
    overall: { n: all.length, mean: all.length ? +(all.reduce((a, b) => a + b, 0) / all.length).toFixed(2) : null, spread: all.length ? Math.max(...all) - Math.min(...all) : null },
  }
  const out = arg('out', join(OUT_DIR, `score-${Date.now()}.json`))
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, JSON.stringify(report, null, 2))
  console.log(`#7511 scoring leg — "${quality}", 1–5, ${calls} fresh calls per sheet, judged by ${ep.model} on ${ep.machine}:`)
  for (const b of bySheet) console.log(`  ${b.sheet.split('/').pop()}: ${b.scores.join(', ')}${b.spread != null ? ` (spread ${b.spread})` : ' (unscored)'}`)
  console.log(`  overall: n=${report.overall.n} mean=${report.overall.mean} spread=${report.overall.spread} — ${meta.calls} calls, ${meta.secs}s, ${meta.promptTokens} prompt tokens`)
  console.log(`record: ${out}`)
  process.exit(0)
}

// ---------------------------------------------------------------- evidence

// #8342/#8459: the automated-evidence writer. A DOM-UI slice cannot show its
// change on a recorded run (the recorder tiles the game canvas, so the canvas
// is byte-identical and the pair-leg reads SAME mechanically); its judgment is
// an automated check that the thing is really there and reachable. This runs
// that check against THIS worktree's HEAD, files the store record, and posts
// the EVIDENCE marker the merge gate re-hashes and verifies. Fail-closed
// everywhere: no class in the meta, a dirty tree, a HEAD that is not the PR's
// head, or a failing check files nothing and posts nothing.
function evidence() {
  const pr = arg('pr')
  const store = arg('store')
  if (!pr || !store) die('evidence needs --pr <n> and --store <squad-slug>')
  if (!/^\d+$/.test(String(pr))) die(`--pr "${pr}" is not a PR number`)
  const timeoutS = Math.max(10, +arg('timeout', 600))
  const repo = process.env.REPO || 'jalfern/retrogames'

  // The PR head and the closing slice's meta — the judge's own honest sources
  // (GraphQL closingIssuesReferences, then the issue body).
  let headSha = ''
  let sliceNo = null
  let meta = null
  try {
    const v = JSON.parse(execFileSync('gh', ['pr', 'view', String(pr), '--json', 'headRefOid'], { encoding: 'utf8' }))
    headSha = String(v.headRefOid || '').trim()
    if (!headSha) die(`PR #${pr} has no headRefOid`)
    const [owner, name] = repo.split('/')
    const q = 'query($owner:String!,$name:String!,$num:Int!){repository(owner:$owner,name:$name){pullRequest(number:$num){closingIssuesReferences(first:10){nodes{number}}}}}'
    const res = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${q}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `num=${pr}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }))
    const issues = res?.data?.repository?.pullRequest?.closingIssuesReferences?.nodes || []
    if (!issues.length) die(`PR #${pr} closes no issue — the slice meta must name the evidence class`)
    sliceNo = issues[0].number
    const body = execFileSync('gh', ['api', `repos/${repo}/issues/${sliceNo}`, '--jq', '.body'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
    meta = parseSliceMeta(body)
  } catch (e) {
    die(`cannot read PR #${pr} or its slice (${String(e.message).split('\n')[0].slice(0, 120)})`)
  }
  if (!meta || !['automated', 'measured'].includes(String(meta.evidence || '').trim().toLowerCase())) {
    die(`slice #${sliceNo} does not name an evidence class — re-file its meta with \`evidence: automated\` (#8342) or \`evidence: measured\` (#8522 item 4) + \`check: <npm alias>\`; the director files it with --evidence <class> --check <alias>`)
  }
  const evidenceClass = String(meta.evidence).trim().toLowerCase()
  const check = String(meta.check || '').trim()
  if (!/^[\w:-]+$/.test(check)) die(`slice #${sliceNo} names no valid check alias (word chars, dash, colon)`)

  // The record binds to the PR's code: run from the PR branch's worktree,
  // clean, at the PR's head. Anything else is evidence for code that is not
  // merging.
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (head.toLowerCase() !== headSha.toLowerCase()) {
    die(`HEAD is ${head.slice(0, 7)} but PR #${pr} is at ${headSha.slice(0, 7)} — run this from the PR branch's worktree`)
  }
  const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()
  if (dirty) {
    die(`the worktree is dirty — commit or clean before recording evidence (the record binds to HEAD, the check ran against the tree):\n${dirty.split('\n').slice(0, 10).join('\n')}`)
  }

  // The check itself — the slice's named npm alias, at this head.
  const t0 = Date.now()
  const r = spawnSync('npm', ['run', check], { encoding: 'utf8', timeout: timeoutS * 1000, maxBuffer: 64 * 1024 * 1024 })
  const out = `${r.stdout || ''}${r.stderr || ''}`
  if (r.error || r.status !== 0) {
    const tail = out.split('\n').slice(-40).join('\n')
    console.error(`critic: \`npm run ${check}\` FAILED (exit ${r.status ?? 'signal/error'}) — no record filed, no marker posted. Tail:\n${tail}`)
    process.exit(1)
  }
  const durationMs = Date.now() - t0

  // File the record FIRST, then post the marker that points at it (#7995's order:
  // a hash of the file cannot live inside the file).
  const stamp = new Date().toISOString()
  const rel = evidenceStoreRel(store, headSha, stamp.replace(/:/g, '-'))
  const rec = {
    kind: 'evidence', evidence: evidenceClass, check,
    pr: Number(pr), headSha,
    verdict: 'PASS', exit: 0,
    stamp, durationMs,
    outputSha256: createHash('sha256').update(out).digest('hex'),
    outputTail: out.slice(-2000),
  }
  const storeRoot = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')
  const { sha256 } = fileEvidenceRecord(storeRoot, rel, rec)
  const marker = evidenceMarker({ check, headSha, storeRel: rel, sha256, evidence: evidenceClass })
  // #8522 item 4: a measured slice's judgment IS its numbers — the check's
  // posted before/after output rides on the PR with the marker, so Jon and
  // the squad read what the check measured without digging the record.
  const numbers = evidenceClass === 'measured' ? `\n\nPosted numbers (\`npm run ${check}\` output, tail):\n${out.slice(-1500)}` : ''
  const bodyTxt = `${marker}\n\n${evidenceClass} evidence for PR #${pr} (slice #${sliceNo}): \`npm run ${check}\` passed at head ${headSha.slice(0, 7)} in ${durationMs}ms — the check that is the judgment on this class (#8342; #8522 item 4). The merge gate re-hashes ${rel} and verifies it is bound to this PR, this head and the slice's named check.${numbers}`
  postComment({ pr, body: bodyTxt, repo })
  console.log(`EVIDENCE: ${evidenceClass} — \`npm run ${check}\` passed at head ${headSha.slice(0, 7)} (${durationMs}ms)`)
  console.log(`record: ${join(storeRoot, rel)}`)
  console.log(`marker posted on PR #${pr} — the merge gate reads it and re-hashes the record (#8342)`)
  process.exit(0)
}

if (cmd === 'judge') await judge()
else if (cmd === 'score') await score()
else if (cmd === 'evidence') evidence()
else { console.error('usage: critic.mjs judge|score|evidence [see header]'); process.exit(2) }