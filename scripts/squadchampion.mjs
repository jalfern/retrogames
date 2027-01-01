#!/usr/bin/env node
// SQUADCHAMPION — #8338: the weekly (and on-demand) champion replay.
//
//   npm run squadchampion -- <game> [--champion <sha>] [--record-champion]
//                            [--current <ref>] [--strictness medium] [--post]
//                            [--plan-only] [--only <q,q>] [--port P]
//                            [--provider omlx] [--store <root>]
//                            [--rec-before <dir>] [--rec-after <dir>]
//
// The champion is the squad's baseline recording at the commit it formed on
// (`baseline/champion-<sha>/` — GRIND CITY: PR #7804's merge base,
// 4d206d68295072e0e27a5483eb06e671ad8b3b99, 2026-12-15); current is a fresh
// recording of main. The critic judges champion vs current on EVERY rubric
// quality, each on the run that shows it (lib/squadchampion.mjs QUALITY_RUN),
// with the proven recipe — `critic.mjs judge` spawned per quality, named
// sheets, both orders, thinking off. Runs that did not exist when the champion
// was recorded are `new`, never compared; a quality reading WORSE than the
// champion goes to the top of the director's next gap list — the table says so
// on its face and `--post` puts it on the goal issue.
//
// One scores.jsonl line is appended, marked `champion` (verdict CHAMPION, the
// per-quality words inside) — never a slice verdict, so the saturation rule
// (#8337) cannot count it. The per-quality records are filed beside the
// verdicts; squad.json is stamped (championSha / championLast / championWords)
// through squadplan's store helpers — the write law: every byte lives under the
// store root, nothing in the repo is written.
//
// The weekly TRIGGER is studio-infra's machine side (warden reminder, launchd
// or a director digest line — `championLast` in squad.json is what any of them
// reads); this CLI is the on-demand half the issue's done-when names.
//
// Recording needs the repo's own instruments: grindbaseline.mjs (#7780, a dev
// server + headless Chrome — it picks its own port unless --port says
// otherwise, so no lane's port is ever touched) and critic.mjs's judge (an
// oMLX endpoint — CRITIC_URL/KEY/MODEL override, as always). --plan-only
// plans and prints the table with no judge calls and no store writes; the
// --rec-before/--rec-after pair runs the whole machine on fixture recordings
// (what squadchampioncheck's end-to-end leg does).

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { homedir } from 'node:os'
import {
  isoStamp, readFlags, routeChangedForRun,
  planComparison, wordOf, buildTable, storeChampion,
  recorderFor, qualityRunFor, recorderRunsFor, unknownRuns,
} from './lib/squadchampion.mjs'
import { readSquadJson, storeRoot as squadStoreRoot, slugify } from './lib/squadplan.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_STORE = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')

const argv = process.argv.slice(2)
const game = argv.find((a) => !a.startsWith('--'))
const flag = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt }
const has = (name) => argv.includes(`--${name}`)
const die = (m) => { console.error(`squadchampion: ${m}`); process.exit(2) }

if (!game) {
  console.error('usage: squadchampion.mjs <game> [--champion <sha>] [--record-champion] [--current <ref>] [--strictness medium] [--post] [--plan-only] [--only <q,q>] [--store <root>] [--rec-before <dir>] [--rec-after <dir>]')
  process.exit(2)
}

const slug = slugify(game)
const root = flag('store', DEFAULT_STORE)
const stamp = isoStamp()
const strictness = flag('strictness', 'medium')
if (!['low', 'medium', 'high'].includes(strictness)) die('--strictness must be low|medium|high')

const git = (args) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8' }).trim()
const baselineRoot = join(squadStoreRoot(slug, { root }), 'baseline')
const note = (m) => console.error(`squadchampion: ${m}`)
// The squad's OWN recorder (#13148): grind-city -> grindbaseline, contra ->
// contrabaseline. Both write the same native recording layout and print the
// same final JSON line ({sha, outDir, …}); both pick their own port.
const recorder = recorderFor(slug)
const recScript = join(REPO, 'scripts', `${recorder}.mjs`)

// ---- the champion --------------------------------------------------------
// baseline/champion-<shortsha>/ — recorded once (--record-champion runs
// grindbaseline at the formation sha and renames the recording), kept from
// then on ("keep them as the champion"). Resolution order: the fixture pair,
// --champion, squad.json's championSha, the one baseline/champion-* dir.
function resolveChampion(squad) {
  const want = flag('champion', '') || squad?.championSha || ''
  const existing = existsSync(baselineRoot)
    ? readdirSync(baselineRoot).filter((f) => f.startsWith('champion-') && existsSync(join(baselineRoot, f))).sort()
    : []
  if (want) {
    const short = want.slice(0, 7)
    const dir = join(baselineRoot, `champion-${short}`)
    if (existsSync(dir)) return { dir, sha: short }
    if (!has('record-champion')) {
      die(`champion-${short} is not recorded yet — run: npm run squadchampion -- ${game} --record-champion --champion ${want}`)
    }
    note(`recording the champion at ${want} (${recorder} — a dev server + Chrome, minutes)...`)
    const out = execFileSync('node', [recScript, want, baselineRoot,
      ...(flag('port', '') ? ['--port', flag('port')] : [])], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
    const rec = JSON.parse(out.trim().split('\n').pop())
    const champDir = join(baselineRoot, `champion-${rec.sha}`)
    if (rec.outDir !== champDir && existsSync(rec.outDir)) renameSync(rec.outDir, champDir)
    if (!existsSync(champDir)) die(`the champion recording did not land at ${champDir}`)
    return { dir: champDir, sha: rec.sha }
  }
  if (existing.length === 1) return { dir: join(baselineRoot, existing[0]), sha: existing[0].slice('champion-'.length) }
  if (existing.length > 1) die(`several champion dirs (${existing.join(', ')}) — name one with --champion <sha>`)
  const hint = slug === 'grind-city'
    ? ' (GRIND CITY: 4d206d68295072e0e27a5483eb06e671ad8b3b99, PR #7804\'s merge base)'
    : ` (the squad's formation commit — the store's first COMPLETE baseline/ recording, every run the quality map names captured${existsSync(baselineRoot) ? `; candidates: ${readdirSync(baselineRoot).filter((f) => !f.startsWith('champion-')).join(', ') || 'none yet'}` : ''})`
  die(`no champion recorded for ${slug} — the squad's formation commit is the champion: run npm run squadchampion -- ${game} --record-champion --champion <formation sha>${hint}`)
}

// ---- the current recording ------------------------------------------------
// baseline/<shortsha>/ — the recorder's own home for a commit's recording;
// reused when the commit already carries one (re-recording is idempotent per
// sha). Default ref: origin/main — "record the current main".
function resolveCurrent() {
  const ref = flag('current', 'origin/main')
  let short = ''
  try { short = git(['rev-parse', '--short', ref]) } catch { die(`cannot resolve "${ref}" — fetch origin first (git -C ${REPO} fetch origin)`) }
  const dir = join(baselineRoot, short)
  if (existsSync(dir) && readdirSync(dir).some((f) => /^run-.+-(judge|game)$/.test(f))) {
    note(`current ${short}: reusing the recording at ${dir}`)
    return { dir, sha: short }
  }
  note(`recording current at ${ref} (${short}) — ${recorder}, minutes...`)
  const out = execFileSync('node', [recScript, ref, baselineRoot,
    ...(flag('port', '') ? ['--port', flag('port')] : [])], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  const rec = JSON.parse(out.trim().split('\n').pop())
  if (!existsSync(rec.outDir)) die(`the current recording did not land at ${rec.outDir}`)
  return { dir: rec.outDir, sha: rec.sha }
}

// ---- the run ----------------------------------------------------------------
function main() {
  const fixture = flag('rec-before', '') && flag('rec-after', '')
  // squad.json is read even in fixture mode — when the fixture store carries
  // one, the replay stamps it like any other (the check asserts that).
  let squad = null
  try { squad = readSquadJson(squadStoreRoot(slug, { root })) } catch { squad = null }
  if (!fixture && !squad) die(`no squad.json at ${squadStoreRoot(slug, { root })} — the squad store for "${game}" does not exist`)

  let champDir, curDir, champSha, curSha
  if (fixture) {
    champDir = resolve(flag('rec-before')); curDir = resolve(flag('rec-after'))
    for (const [what, d] of [['--rec-before', champDir], ['--rec-after', curDir]]) {
      if (!existsSync(d)) die(`${what} dir not found: ${d}`)
    }
    champSha = 'fixture-champ'; curSha = 'fixture-current'
  } else {
    const c = resolveChampion(squad)
    champDir = c.dir; champSha = c.sha
    const cur = resolveCurrent()
    curDir = cur.dir; curSha = cur.sha
    // Route flags: the comparator is recorder-agnostic — grindbaseline's
    // --flags mode reads both dirs' baseline.json and compares per run
    // (same-route iff every mark's sim hash matches and the trace stays
    // within tolerance); contra's runs carry hashes+trace like grind-city's.
    // Regenerated when the current dir carries no flags yet; a failure here
    // is noise — the judge falls back to the pair leg.
    if (!readFlags(curDir) && existsSync(join(champDir, 'baseline.json')) && existsSync(join(curDir, 'baseline.json'))) {
      try {
        execFileSync('node', [join(REPO, 'scripts', 'grindbaseline.mjs'), '--flags', champDir, curDir], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
        note('route flags compared (grindbaseline --flags)')
      } catch (e) { note(`route flags unavailable (${String(e.message).split('\n')[0].slice(0, 90)}) — the pair leg judges`) }
    }
  }

  const flags = readFlags(curDir)
  // The squad's OWN map (#13148): the runs its recorder knows, the run that
  // shows each quality — pinned before the judge spawns, for both shapes.
  const qRun = qualityRunFor(slug)
  const unknown = unknownRuns(qRun, recorderRunsFor(slug))
  if (unknown.length) die(`${recorderFor(slug)}: the quality map names runs the recorder does not know: ${unknown.join(', ')}`)
  const plan = planComparison({ champDir, curDir, qualityRun: qRun })

  // --plan-only: the documented contract (the header) — the plan and the
  // table, NO judge calls, NO store writes. The word column reads `—`: the
  // plan names the run that shows each quality; nothing has been judged yet.
  // This branch used to sit AFTER the judge loop — the note said "no judge
  // calls" while eight were spent (#13148's own repro is --plan-only).
  if (has('plan-only')) {
    const words = {}
    for (const q of plan.qualities) if (q.state === 'compare') words[q.key] = '—'
    console.log(buildTable({ game: slug, stamp, champSha, curSha, plan, words }))
    note('plan-only: no judge calls, no store writes')
    return
  }

  // ---- judge every compare-able quality on its run -------------------------
  const only = flag('only', '').split(',').map((s) => s.trim()).filter(Boolean)
  const words = {}
  const records = []
  for (const q of plan.qualities) {
    if (q.state !== 'compare') { words[q.key] = q.state.toUpperCase(); continue }
    if (only.length && !only.includes(q.key) && !only.includes(q.name)) continue
    const routeChanged = routeChangedForRun(flags, q.run)
    const outDir = join(tmpdir(), 'forge-squadchampion')
    mkdirSync(outDir, { recursive: true })
    const outFile = join(outDir, `champion-${stamp}-${q.key}.json`)
    note(`judging ${q.name} on run "${q.run}"${routeChanged ? ' (route-changed — the absolute leg)' : ''}...`)
    let rec
    try {
      execFileSync('node', [join(REPO, 'scripts', 'critic.mjs'), 'judge',
        '--before', champDir, '--after', curDir, '--target', q.name, '--only', q.key, '--run', q.run,
        '--strictness', strictness, '--out', outFile, '--provider', flag('provider', 'omlx'),
        ...(routeChanged ? ['--route-changed'] : [])],
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'ignore', 'pipe'] })
    } catch (e) {
      // exit 1 = the slice-bar REJECT — still a judged record (the replay reads
      // the WORD, not the pass rule: a circle rejects at the bar and reports
      // SAME). exit 2 / no record = a real failure (endpoint, usage, setup).
      if (e.status === 1 && existsSync(outFile)) { /* judged: read it below */ }
      else die(`the judge failed on ${q.name}: ${String(e.stderr || e.message).split('\n').slice(-3).join(' ').slice(0, 300)}`)
    }
    try { rec = JSON.parse(readFileSync(outFile, 'utf8')) } catch { die(`the judge left no record for ${q.name} at ${outFile}`) }
    records.push({ __quality: q.key, record: rec })
    words[q.key] = wordOf(rec)
  }

  const table = buildTable({ game: slug, stamp, champSha, curSha, plan, words })

  const { dir, line } = storeChampion({ root, slug, stamp, champSha, curSha, plan, words, records, table, squad })
  note(`${records.length} record(s) filed at ${dir}`)
  note(`one champion line appended to scores.jsonl (${line.calls} calls, ${line.secs}s, ${line.model || 'no judge'})`)
  console.log(table)

  if (has('post')) {
    const goal = squad?.goalIssue
    if (!goal) die('--post needs the squad.json goalIssue')
    try {
      execFileSync('gh', ['issue', 'comment', String(goal), '--repo', 'jalfern/retrogames', '--body-file', '-'], { input: table, encoding: 'utf8' })
      note(`table posted on the goal issue #${goal}`)
    } catch (e) { die(`the goal-issue post failed: ${String(e.message).split('\n')[0].slice(0, 160)}`) }
  }
}

main()