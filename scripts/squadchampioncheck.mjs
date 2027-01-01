#!/usr/bin/env node
// SQUADCHAMPIONCHECK — #8338's done-when, one by one:
//
//   "A check proves the weekly comparison on fixture recordings, including a
//    circle (two slices that each passed their own gate and net to SAME),
//    and reports it as SAME."
//
//   A  the pure machine — always, no store, no network, no Chrome:
//      QUALITY_RUN pinned to the recorder's run set; the plan's compare /
//      new / gone states on fixture recordings (a run the champion never had
//      is new, never compared); route flags; the word derivation (the pair
//      leg AND the absolute leg of a route-changed pair); the circle — the
//      net-same read reports SAME on every quality; the WORSE law on the
//      table's face; the champion line's shape (ONE line, marked CHAMPION,
//      never a PASS — the saturation rule (#8337) counts slice verdicts
//      only); the store shaping under the write law (records beside the
//      verdicts, exactly one scores line, squad.json stamped through
//      squadplan's helpers); scores.jsonl noise tolerance.
//   B  the CLI end to end on fixture recordings through a MOCK judge endpoint
//      (criticcheck's pattern: the pair question reads SAME — the honest read
//      of two identical fixture recordings — the absolute reads SCORE: 3):
//      the whole machine runs — plan, one judge spawn per quality, the
//      records, the one champion line, the table — and the circle is reported
//      SAME. It needs Chrome for the sheet stage; without one the leg SKIPs
//      (criticcheck's precedent) and leg A still proves the machine. The repo
//      is proven untouched: every byte the CLI wrote lives under the store.
//   C  the live store, read-only: every squad's champion state printed (a
//      stamped championSha must carry its recording dir — the one live
//      assertion, a store-consistency law, not a transient state). Grind
//      City's backfill command is printed with the formation commit (#7804's
//      merge base, 4d206d6…, 2026-12-15).
//
// Fixture recordings are the recorder's native layout (run-<id>-judge/ +
// run-<id>-game/, one tiny PNG per frame — criticcheck's TINY_PNG idea);
// the judge leg composes real sheets from them under Chrome. #13148 added the
// SECOND recorder's shape: judge-only fixtures (run-<id>-judge/ and nothing
// else — contrabaseline's layout) on the contra map, planned and run through
// the whole CLI (leg A 2b, leg B2), with the refusals re-proved for both, and
// --plan-only pinned to its documented contract (leg B2b: zero judge calls,
// zero store writes — the branch used to sit after the judge loop).

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { homedir } from 'node:os'
import http from 'node:http'
import {
  QUALITY_RUN, CONTRA_QUALITY_RUN, CONTRA_RUNS,
  QUALITY_RUN_BY_GAME, planComparison, wordOf, buildTable, championLine,
  storeChampion, readScores, routeChangedForRun, mkFixtureRec, rmTree,
  recorderFor, qualityRunFor, recorderRunsFor, unknownRuns,
} from './lib/squadchampion.mjs'
import { QUALITIES } from './lib/critic.mjs'
import { readSquadJson, writeSquadJson } from './lib/squadplan.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let pass = 0
let fail = 0
const ok = (cond, msg) => {
  if (cond) { pass++; console.log(`  ok  — ${msg}`) } else { fail++; console.log(`  FAIL — ${msg}`) }
}
const say = (m) => console.log(m)

// A judge record fixture: the pair leg decides unless routeChanged (the
// absolute leg reads its scores — #7554's recipe for a moved route).
const rec = (pair, extra = {}) => ({
  pairVerdicts: pair,
  absScores: extra.absScores ?? { before: { park: 3 }, after: { park: 3 } },
  target: extra.target ?? 'park',
  routeChanged: !!extra.routeChanged,
})

// ---------------------------------------------------------------- A

function legA() {
  say('A — the pure machine (fixture recordings, fixture records; no store, no network, no Chrome)')

  // 1. the map is complete and pinned to the recorder's runs — for BOTH
  //    recorders (#13148): the default (grind-city) and every mapped squad.
  const slugs = new Set(['grind-city', ...Object.keys(QUALITY_RUN_BY_GAME)])
  for (const s of slugs) {
    const qRun = qualityRunFor(s), rRuns = recorderRunsFor(s)
    ok(QUALITIES.every((q) => qRun[q.key]), `${s}: every rubric quality (${QUALITIES.length}) names the run that shows it`)
    ok(unknownRuns(qRun, rRuns).length === 0, `${s}: every mapped run is a run the recorder knows`)
  }
  ok(recorderFor('contra') === 'contrabaseline' && recorderFor('grind-city') === 'grindbaseline' && recorderFor('fixture-game') === 'grindbaseline',
    'recorder resolution (#13148): contra -> contrabaseline; every other slug -> grindbaseline')

  // 1b. the refusals, re-proved for both shapes: a map naming runs the
  //    recorder does not know is a config error the CLI dies on.
  ok(unknownRuns({ ...CONTRA_QUALITY_RUN, look: 'line' }, CONTRA_RUNS).join(',') === 'line',
    'refusal: a contra map naming a grind-city run (line) is refused')
  ok(unknownRuns(QUALITY_RUN, CONTRA_RUNS).sort().join(',') === 'flip,line,rail',
    'refusal: the grind-city map on the contra recorder names runs it does not know')

  // 2. the plan: compare / new / gone on fixture recordings
  const base = mkdtempSync(join(tmpdir(), 'squadchamp-a-'))
  const runs5 = ['flat', 'rail', 'flip', 'ramp', 'line']
  const champ = mkFixtureRec(join(base, 'champ'), runs5)
  const cur = mkFixtureRec(join(base, 'cur'), [...runs5, 'east', 'east2'])
  const plan = planComparison({ champDir: champ, curDir: cur })
  ok(plan.qualities.every((q) => q.state === 'compare'), 'all 8 qualities compare when both sides carry their run')
  ok(plan.runs.new.join(',') === 'east,east2' && plan.runs.gone.length === 0, 'a run the champion never had is new, not compared (a new level)')
  rmSync(join(cur, 'run-line-judge'), { recursive: true, force: true })
  rmSync(join(cur, 'run-line-game'), { recursive: true, force: true })
  const plan2 = planComparison({ champDir: champ, curDir: cur })
  ok(plan2.qualities.filter((q) => q.state === 'gone').map((q) => q.key).sort().join(',') === 'camera,look,momentum,park', 'a run the current recording lost marks exactly its qualities gone')
  ok(plan2.runs.gone.join(',') === 'line', 'the lost run is listed gone')

  // 2b. the SECOND shape (#13148): judge-only recordings — contrabaseline's
  //    layout, no game camera — plan on the contra map. The judge reads the
  //    game-camera qualities off the judging frames (critic.mjs's
  //    single-camera fallback), so the plan compares all eight. The same
  //    recordings under the grind-city map are `missing` — the plan says a
  //    config error out loud, never compares what the map cannot name.
  const cChamp = mkFixtureRec(join(base, 'c-champ'), CONTRA_RUNS, { judgeOnly: true })
  const cCur = mkFixtureRec(join(base, 'c-cur'), [...CONTRA_RUNS, 'new-level-run'], { judgeOnly: true })
  const cPlan = planComparison({ champDir: cChamp, curDir: cCur, qualityRun: CONTRA_QUALITY_RUN })
  ok(cPlan.qualities.every((q) => q.state === 'compare'), 'contra shape: all 8 qualities compare on judge-only recordings')
  ok(cPlan.runs.new.join(',') === 'new-level-run' && cPlan.runs.gone.length === 0, 'contra shape: a run the champion never had is new, not compared')
  const cWords = {}
  for (const q of QUALITIES) cWords[q.key] = wordOf(rec({ [q.key]: { side: 'same' } }, { target: q.name }))
  const cTable = buildTable({ game: 'contra', stamp: 'fixture-stamp', champSha: 'a1b2c3d', curSha: 'e4f5g6h', plan: cPlan, words: cWords })
  ok((cTable.match(/\bSAME\b/g) || []).length >= QUALITIES.length && /jungle-run/.test(cTable), 'the contra table reports the circle as SAME on its own runs')
  const wrongPlan = planComparison({ champDir: cChamp, curDir: cCur, qualityRun: QUALITY_RUN })
  ok(wrongPlan.qualities.every((q) => q.state === 'missing'), 'the wrong map is caught: grind-city runs on contra recordings are missing, never compared')

  // 3. route flags: a moved route sends the judge to its absolute leg
  const flags = { flags: { 'flip-judge': 'route-changed', 'flip-game': 'same-route', 'rail-judge': 'same-route', 'rail-game': 'same-route' } }
  ok(routeChangedForRun(flags, 'flip') === true && routeChangedForRun(flags, 'rail') === false && routeChangedForRun(null, 'flip') === false,
    'a route-changed camera flags the run; same-route does not; no flags file does not')

  // 4. the word derivation — the pair leg and the absolute leg
  ok(wordOf(rec({ park: { side: 'after' } })) === 'BETTER', 'pair after -> BETTER')
  ok(wordOf(rec({ park: { side: 'before' } })) === 'WORSE', 'pair before -> WORSE')
  ok(wordOf(rec({ park: { side: 'same' } })) === 'SAME', 'pair same -> SAME')
  ok(wordOf(rec({})) === "CAN'T TELL", 'pair absent -> CAN\'T TELL (never a guess)')
  ok(wordOf(rec({}, { routeChanged: true, absScores: { before: { park: 2 }, after: { park: 4 } } })) === 'BETTER', 'route-changed: the absolute leg reads up -> BETTER')
  ok(wordOf(rec({}, { routeChanged: true, absScores: { before: { park: 4 }, after: { park: 2 } } })) === 'WORSE', 'route-changed: the absolute leg reads down -> WORSE')
  ok(wordOf(rec({}, { routeChanged: true, absScores: { before: { park: 3 }, after: { park: 3 } } })) === 'SAME', 'route-changed: equal scores -> SAME')
  ok(wordOf(null) === "CAN'T TELL", 'no record -> CAN\'T TELL')

  // 5. THE CIRCLE — two slices that each passed their own gate and net to the
  //    same read: the blind comparison knows nothing of the slices in between.
  const circleWords = {}
  for (const q of QUALITIES) circleWords[q.key] = wordOf(rec({ [q.key]: { side: 'same' } }, { target: q.name }))
  ok(QUALITIES.every((q) => circleWords[q.key] === 'SAME'), 'the circle: the net-same read reports SAME on every quality')
  const circlePlan = planComparison({ champDir: champ, curDir: mkFixtureRec(join(base, 'cur2'), runs5) })
  const circleTable = buildTable({ game: 'fixture', stamp: 'fixture-stamp', champSha: 'a1b2c3d', curSha: 'e4f5g6h', plan: circlePlan, words: circleWords })
  ok(!/WORSE|BETTER/.test(circleTable) && (circleTable.match(/\bSAME\b/g) || []).length >= QUALITIES.length, 'the table reports the circle as SAME and claims no BETTER/WORSE')

  // 6. the WORSE law, on the table's face
  const worseWords = { ...circleWords, board: 'WORSE' }
  const worseTable = buildTable({ game: 'fixture', stamp: 'fixture-stamp', champSha: 'a1b2c3d', curSha: 'e4f5g6h', plan: circlePlan, words: worseWords })
  ok(/WORSE since formation: board \(rail\)/.test(worseTable) && /top of the director's next gap list/.test(worseTable),
    'a WORSE quality is named and goes to the top of the director\'s next gap list')

  // 7. the new state states itself, never a word (the issue's law)
  const newWords = { ...circleWords }
  delete newWords.camera
  const newPlan = planComparison({ champDir: champ, curDir: mkFixtureRec(join(base, 'cur3'), [...runs5, 'east']) })
  const newTable = buildTable({ game: 'fixture', stamp: 'fixture-stamp', champSha: 'a1b2c3d', curSha: 'e4f5g6h', plan: newPlan, words: newWords })
  ok(/new/.test(newTable) && /east/.test(newTable), 'a run the champion never had is reported new in the table')

  // 8. the champion line: ONE line, marked, never a slice verdict
  const judgeRec = { meta: { calls: 2, secs: 1.5, promptTokens: 10, completionTokens: 5, machine: 'm', model: 'j' }, strictness: 'medium' }
  const line = championLine({ stamp: 's', champSha: 'a1', curSha: 'b2', strictness: 'medium', plan: circlePlan, words: circleWords, records: [judgeRec] })
  ok(line.verdict === 'CHAMPION' && line.champion === true && line.pr === null, 'the champion line is marked CHAMPION — never a PASS, never a slice verdict (saturation counts slice verdicts only, #8337)')
  ok(line.words && line.words.park === 'SAME' && line.calls === 2 && line.secs === 1.5 && line.model === 'j', 'the line carries the words and the summed cost')

  // 9. the store shaping, under the write law
  const store = mkdtempSync(join(tmpdir(), 'squadchamp-store-'))
  const squadDir = join(store, 'fixture-game')
  mkdirSync(squadDir, { recursive: true })
  writeSquadJson(squadDir, { game: 'fixture-game', dir: 'FixtureGame', goalIssue: 0, lanes: ['c'], formed: true })
  writeFileSync(join(squadDir, 'scores.jsonl'), 'not json at all\n' + JSON.stringify({ stamp: 'v1', verdict: 'PASS', target: 'park' }) + '\n')
  ok(readScores(store, 'fixture-game').length === 1 && readScores(store, 'fixture-game')[0].verdict === 'PASS', 'scores noise is skipped, verdicts read')
  const stored = storeChampion({
    root: store, slug: 'fixture-game', stamp: 'fix-stamp', champSha: 'a1b2c3d', curSha: 'e4f5g6h',
    plan: circlePlan, words: circleWords, table: circleTable,
    records: [{ __quality: 'park', record: { ...judgeRec, verdict: 'REJECT', target: 'park' } }],
    squad: readSquadJson(squadDir),
  })
  ok(existsSync(join(stored.dir, 'park.json')) && existsSync(join(stored.dir, 'table.md')), 'the record and the table are filed beside the verdicts')
  const scores = readScores(store, 'fixture-game')
  ok(scores.length === 2 && scores[1].verdict === 'CHAMPION' && scores[1].champion === true, 'exactly ONE champion line appended, marked')
  const squad2 = readSquadJson(squadDir)
  ok(squad2.championSha === 'a1b2c3d' && squad2.championLast === 'fix-stamp' && squad2.championWords?.park === 'SAME', 'squad.json is stamped through the store helpers (the write law)')

  rmTree(base)
  rmTree(store)
}

// ---------------------------------------------------------------- B

function mockJudgeServer() {
  // criticcheck's mock: the pair question -> SAME (the honest read of two
  // identical fixture recordings — the circle), the absolute question ->
  // SCORE: 3, the gap question -> three numbered gaps. `calls()` counts the
  // judge requests served — leg B2b pins --plan-only to ZERO of them.
  let calls = 0
  const server = http.createServer((req, res) => {
    if (req.url === '/models') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ data: [{ id: 'mock-judge' }] })); return }
    calls++
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      let answer = 'SAME'
      try {
        const text = JSON.stringify(JSON.parse(body).messages?.[0]?.content || [])
        if (/Score this sheet 1 to 5/.test(text)) answer = 'SCORE: 3'
        else if (/biggest gaps/.test(text)) answer = '1. gap one\n2. gap two\n3. gap three'
      } catch { /* unparseable request: SAME */ }
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { content: answer } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }))
    })
  })
  return new Promise((res) => server.listen(0, '127.0.0.1', () => res({ server, port: server.address().port, calls: () => calls })))
}

const gitStatus = () => { try { return execFileSync('git', ['-C', REPO, 'status', '--porcelain'], { encoding: 'utf8' }) } catch { return '' } }

// ASYNC spawn — the mock judge server lives in THIS process's event loop;
// execFileSync would block it and the judge's fetch would hang forever (the
// deadlock criticcheck's async judgeRun exists to avoid).
const runCli = (args, env) => new Promise((res) => {
  const p = spawn('node', args, { env, stdio: ['ignore', 'pipe', 'pipe'] })
  let stdout = ''
  let stderr = ''
  p.stdout.on('data', (d) => { stdout += d })
  p.stderr.on('data', (d) => { stderr += d })
  p.on('close', (code) => res({ code, stdout, stderr }))
})

async function legB() {
  say('B — the CLI end to end on fixture recordings through the mock judge (the circle, reported SAME)')
  const store = mkdtempSync(join(tmpdir(), 'squadchamp-b-store-'))
  const squadDir = join(store, 'fixture-game')
  mkdirSync(squadDir, { recursive: true })
  writeSquadJson(squadDir, { game: 'fixture-game', dir: 'FixtureGame', goalIssue: 0, lanes: ['c'], formed: true, dryRun: false, replanHours: 4 })
  const base = mkdtempSync(join(tmpdir(), 'squadchamp-b-rec-'))
  const runs5 = ['flat', 'rail', 'flip', 'ramp', 'line']
  const champ = mkFixtureRec(join(base, 'champ'), runs5)
  const cur = mkFixtureRec(join(base, 'cur'), runs5) // identical — the circle
  const mock = await mockJudgeServer()
  const env = { ...process.env, CRITIC_URL: `http://127.0.0.1:${mock.port}`, CRITIC_KEY: 'mock', CRITIC_MODEL: 'mock-judge' }
  const before = gitStatus()
  const r = await runCli([join(REPO, 'scripts', 'squadchampion.mjs'), 'fixture-game',
    '--rec-before', champ, '--rec-after', cur, '--store', store, '--strictness', 'medium'], env)
  mock.server.close()
  if (r.code !== 0) {
    if (/chrome|browser|launch|boot/i.test(`${r.stderr}${r.stdout}`)) {
      say('  SKIP — no Chrome for the sheet stage (the launchChrome ladder failed); leg A still proves the machine')
      rmTree(store); rmTree(base)
      return
    }
    fail++
    console.log(`  FAIL — the CLI died (exit ${r.code}): ${r.stderr.split('\n').slice(-3).join(' ').slice(0, 300)}`)
    rmTree(store); rmTree(base)
    return
  }
  const out = r.stdout

  const scores = readScores(store, 'fixture-game')
  const champLine = scores.find((s) => s.verdict === 'CHAMPION')
  ok(!!champLine, 'the CLI appended the champion line')
  ok(champLine && QUALITIES.every((q) => champLine.words?.[q.key] === 'SAME'),
    'the circle reports SAME on every quality — the mock reads the identical fixture recordings the way a real critic reads a net-same week')
  ok(out && /CHAMPION REPLAY/.test(out) && !/WORSE|BETTER/.test(out), 'the printed table reports the circle as SAME')
  const verdictsDir = join(squadDir, 'verdicts')
  const stumps = existsSync(verdictsDir) ? readdirSync(verdictsDir).filter((d) => d.startsWith('champion-')) : []
  const nRecords = stumps.length === 1 ? readdirSync(join(verdictsDir, stumps[0])).filter((f) => f.endsWith('.json')).length : 0
  ok(stumps.length === 1 && nRecords === QUALITIES.length, `all ${QUALITIES.length} quality records are filed beside the verdicts (one champion dir)`)
  const squad = readSquadJson(squadDir)
  ok(!!squad?.championLast && squad.championWords?.park === 'SAME', 'squad.json carries the replay stamp and the words')
  ok(gitStatus() === before, 'the repo is untouched — every byte the CLI wrote lives under the store root (the write law)')

  rmTree(store); rmTree(base)
}

// B2 — the SECOND recorder's shape (#13148): the contra fixture squad on
// judge-only recordings (contrabaseline's layout: run-<id>-judge/ and nothing
// else) through the whole CLI. This is the end-to-end proof of the
// single-camera fallback: the four game-camera qualities (camera, park,
// momentum, look) would crash the judge's pair leg on these recordings
// before #13148 — sheets['game|…'] was undefined. The mock reads the
// identical fixtures the way a real critic reads a net-same week: SAME.
async function legBContra() {
  say('B2 — the CLI end to end on the second recorder\'s shape (judge-only fixtures, the contra map)')
  const store = mkdtempSync(join(tmpdir(), 'squadchamp-b2-store-'))
  const squadDir = join(store, 'contra')
  mkdirSync(squadDir, { recursive: true })
  writeSquadJson(squadDir, { game: 'contra', dir: 'Contra', goalIssue: 12979, lanes: ['b', 'c', 'd', 'mini'], formed: true, dryRun: false, replanHours: 4 })
  const base = mkdtempSync(join(tmpdir(), 'squadchamp-b2-rec-'))
  const champ = mkFixtureRec(join(base, 'champ'), CONTRA_RUNS, { judgeOnly: true })
  const cur = mkFixtureRec(join(base, 'cur'), CONTRA_RUNS, { judgeOnly: true }) // identical — the circle
  const mock = await mockJudgeServer()
  const env = { ...process.env, CRITIC_URL: `http://127.0.0.1:${mock.port}`, CRITIC_KEY: 'mock', CRITIC_MODEL: 'mock-judge' }
  const before = gitStatus()
  const r = await runCli([join(REPO, 'scripts', 'squadchampion.mjs'), 'contra',
    '--rec-before', champ, '--rec-after', cur, '--store', store, '--strictness', 'medium'], env)
  mock.server.close()
  if (r.code !== 0) {
    if (/chrome|browser|launch|boot/i.test(`${r.stderr}${r.stdout}`)) {
      say('  SKIP — no Chrome for the sheet stage (the launchChrome ladder failed); leg A still proves the machine')
      rmTree(store); rmTree(base)
      return
    }
    fail++
    console.log(`  FAIL — the CLI died on the contra shape (exit ${r.code}): ${r.stderr.split('\n').slice(-3).join(' ').slice(0, 300)}`)
    rmTree(store); rmTree(base)
    return
  }
  const out = r.stdout

  const scores = readScores(store, 'contra')
  const champLine = scores.find((s) => s.verdict === 'CHAMPION')
  ok(!!champLine, 'the contra CLI appended the champion line')
  const gameCamQuals = QUALITIES.filter((q) => q.camera === 'game').map((q) => q.key)
  ok(champLine && gameCamQuals.every((k) => champLine.words?.[k] === 'SAME'),
    `the judge-only fallback holds end to end — the game-camera qualities (${gameCamQuals.join(', ')}) read SAME off the judging camera`)
  ok(champLine && QUALITIES.every((q) => champLine.words?.[q.key] === 'SAME'), 'the contra circle reports SAME on every quality')
  ok(out && /CHAMPION REPLAY — contra/.test(out) && !/WORSE|BETTER/.test(out), 'the printed table is the contra circle')
  const verdictsDir = join(squadDir, 'verdicts')
  const stumps = existsSync(verdictsDir) ? readdirSync(verdictsDir).filter((d) => d.startsWith('champion-')) : []
  const nRecords = stumps.length === 1 ? readdirSync(join(verdictsDir, stumps[0])).filter((f) => f.endsWith('.json')).length : 0
  ok(stumps.length === 1 && nRecords === QUALITIES.length, `all ${QUALITIES.length} quality records are filed for the contra shape (one champion dir)`)
  const squad = readSquadJson(squadDir)
  ok(!!squad?.championLast && squad.championWords?.look === 'SAME', 'squad.json carries the replay stamp and the words')
  ok(gitStatus() === before, 'the repo is untouched on the contra shape too — every byte lives under the store root')

  // B2b — --plan-only keeps its documented contract: the plan and the table,
  // NO judge calls, NO store writes. The branch used to sit AFTER the judge
  // loop — the note said "no judge calls" while eight were spent (#13148's
  // own repro is --plan-only). A fresh store proves the no-writes half; the
  // mock's counter proves the no-judge half.
  const store2 = mkdtempSync(join(tmpdir(), 'squadchamp-b2b-store-'))
  const mock2 = await mockJudgeServer()
  const env2 = { ...process.env, CRITIC_URL: `http://127.0.0.1:${mock2.port}`, CRITIC_KEY: 'mock', CRITIC_MODEL: 'mock-judge' }
  const r2 = await runCli([join(REPO, 'scripts', 'squadchampion.mjs'), 'contra',
    '--rec-before', champ, '--rec-after', cur, '--store', store2, '--plan-only'], env2)
  mock2.server.close()
  ok(r2.code === 0, 'plan-only exits clean on the contra shape')
  ok(mock2.calls() === 0, `plan-only spends no judge calls (the mock served ${mock2.calls()})`)
  ok(/CHAMPION REPLAY — contra/.test(r2.stdout), 'plan-only prints the contra plan table')
  ok(!existsSync(join(store2, 'contra', 'scores.jsonl')), 'plan-only writes no store bytes')
  rmTree(store2)

  rmTree(store); rmTree(base)
}

// ---------------------------------------------------------------- C

function legC() {
  say('C — the live store, read-only (the champion state printed; the stamped sha must carry its dir)')
  const store = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')
  if (!existsSync(store)) { say(`  no store at ${store} — nothing to read`); return }
  const squads = readdirSync(store).filter((d) => existsSync(join(store, d, 'squad.json')))
  if (!squads.length) { say('  no squad stores'); return }
  for (const slug of squads) {
    const squad = readSquadJson(join(store, slug)) || {}
    const short = (squad.championSha || '').slice(0, 7)
    if (short) ok(existsSync(join(store, slug, 'baseline', `champion-${short}`)), `${slug}: championSha ${short} carries baseline/champion-${short}/`)
    const last = readScores(store, slug).filter((s) => s.verdict === 'CHAMPION').pop()
    const words = last?.words ? Object.entries(last.words).map(([k, w]) => `${k}:${w}`).join(' ') : ''
    console.log(`  ${slug}: champion ${short || 'none'} — last replay ${last?.stamp ?? 'never'}${words ? ` (${words})` : ''}`)
    if (!short) {
      if (slug === 'grind-city') {
        console.log("  grind-city backfill: npm run squadchampion -- grind-city --record-champion --champion 4d206d68295072e0e27a5483eb06e671ad8b3b99  (PR #7804's merge base — the commit the squad formed on, 2026-12-15)")
      } else {
        // #13148: every squad has a backfill line from its OWN recorder — the
        // formation sha is the director's call; the store's candidates printed.
        const cands = existsSync(join(store, slug, 'baseline'))
          ? readdirSync(join(store, slug, 'baseline')).filter((f) => !f.startsWith('champion-')).sort()
          : []
        console.log(`  ${slug} backfill: npm run squadchampion -- ${slug} --record-champion --champion <formation sha>  (${recorderFor(slug)}; store candidates: ${cands.join(', ') || 'none'})`)
      }
    }
  }
}

// ---------------------------------------------------------------- run

legA()
await legB()
await legBContra()
legC()
console.log(`\nsquadchampioncheck: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)