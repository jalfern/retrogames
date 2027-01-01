// SQUADCHAMPION — the champion replay (#8338): the squad's net effect, judged blind.
//
// Every squad slice is judged against its own merge base; with the bar at
// "better" (#8294) that still allows a circle — A beats its base on one
// quality, B beats A on another while costing the first, and a week of passes
// ends level. The champion replay is the same comparison made by the critic on
// a schedule: the CHAMPION is the squad's baseline recording at the commit it
// formed on (`~/Dev/forge-squads/<game>/baseline/champion-<sha>/` — for
// GRIND CITY, PR #7804's merge base on 2026-12-15), CURRENT is a fresh
// recording of main, and the two are judged on every rubric quality, each on
// the run that shows it (QUALITY_RUN below), with the proven recipe
// (scripts/critic.mjs judge: named sheets, description first, both orders,
// thinking off). Jon's plan judges the experiment by a blind before-and-after;
// this is that, made by the critic.
//
// The laws this module owns (the issue's, mechanical):
//   - a run that did not exist when the champion was recorded (a new level)
//     is `new`, not compared; a champion-only run is `gone`, noted;
//   - the circle — two slices that each passed their own gate and net to the
//     same read — reports SAME on every quality: the comparison is blind, it
//     knows nothing of the slices in between;
//   - any quality that reads WORSE than the champion goes to the top of the
//     director's next gap list — the table says so on its face;
//   - ONE scores.jsonl line is appended, marked `champion` (verdict
//     `CHAMPION`, the per-quality words inside). It is never a slice verdict:
//     the saturation rule (#8337) counts slice verdicts only — `isMove`
//     requires a PASS line — so a champion line can neither move nor flat a
//     pass's window. The per-quality verdict records are filed beside the
//     verdicts (`verdicts/champion-<stamp>/<quality>.json`), and the replay
//     stamps squad.json (`championSha`, `championLast`, `championWords`)
//     through squadplan's store helpers — the write law holds: every byte
//     this module writes lives under the squad store root.
//
// Pure where it can be: the plan, the word derivation and the table need no
// store and no network; the CLI (scripts/squadchampion.mjs) owns the spawning
// and the gh post. The judge itself is critic.mjs's — its recipe is proven by
// criticcheck, and this module only reads its record.

import { existsSync, readFileSync, mkdirSync, writeFileSync, appendFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { namedVerdictWord, recordingRuns, QUALITIES } from './critic.mjs'
import { readSquadJson, writeSquadJson } from './squadplan.mjs'

// The run that shows each rubric quality — the map the replay judges on. One
// place to change it; the director may re-weight a quality's run at filing
// time (a slice names its own), but the champion replay is the squad's stable
// comparison, so its map is stable too. The rationale per entry is the run's
// own recorded feature (scripts/grindbaseline.mjs RUNS):
//   animation -> flip    the committed flip + its landing: weight shifts, knees bend, poses flow
//   board     -> rail    board and feet stay connected through the grind
//   camera    -> line    the whole line at speed: follows smoothly, shows the heading
//   park      -> line    clear lines to skate, ramps and edges readable at speed
//   momentum  -> line    speed builds and carries on the fast late line
//   tricks    -> flip    a committed trick, readable and distinct, with its landing
//   look      -> line    the world around the line at speed: materials, lighting, depth
//   effects   -> rail    sparks on the grind — the rubric line's first answer
// The breadth runs (east*) are counted, not scored (the rubric's breadth law) —
// they appear in the table's runs line (new/gone), never judged here.
export const QUALITY_RUN = {
  animation: 'flip',
  board: 'rail',
  camera: 'line',
  park: 'line',
  momentum: 'line',
  tricks: 'flip',
  look: 'line',
  effects: 'rail',
}

// The run ids the recorder knows (#7814's breadth law grew the east legs).
// The check pins QUALITY_RUN against this set; the plan itself validates
// against the recording dirs' own contents, never against this list.
export const RECORDER_RUNS = ['flat', 'rail', 'flip', 'ramp', 'line', 'east', 'east2', 'east3']

// ---- the second squad (#13148) ---------------------------------------------
// SQUADCHAMPION is not grind-city-only: each squad's champion replay resolves
// its OWN recorder and its OWN quality→run map. The map is the same law as
// QUALITY_RUN's — one place to change it, rationale per entry in the run's own
// recorded feature (scripts/contrabaseline.mjs RUNS, #13022). CONTRA's
// recorder is judge-camera-only ("Contra has no second lens") — the judge's
// single-camera fallback (#13148, critic.mjs) reads the game-camera qualities
// off the judging frames, so the camera a quality maps to is moot here; what
// the map picks is the run that SHOWS the quality.
//   animation -> roster-run  the boss roster answers at the boss moment — the
//                            character variety and poses, readable and distinct
//   board     -> bridge-run  the chase with the fuse under the runner's feet —
//                            the closest contact read: feet stay on the bridge
//   camera    -> jungle-run  the whole stage from the drop — follows smoothly,
//                            shows the heading
//   park      -> falls-run   the waterfall canyon — geometry readable at speed
//   momentum  -> jungle-run  speed builds and carries on the standard leg
//   tricks    -> boss-run    the boss gate — committed actions, readable
//   look      -> falls-run   the canyon's materials, lighting, depth (#13148's
//                            own suggestion: look/effects -> falls-run or
//                            jungle-run)
//   effects   -> jungle-run  the game answers what you do — muzzle flash, the
//                            explosions of the standard leg
// The breadth runs (hangar-run, hull-run) are counted, not scored (the
// rubric's breadth law) — they appear in the table's runs line, never judged.
export const CONTRA_QUALITY_RUN = {
  animation: 'roster-run',
  board: 'bridge-run',
  camera: 'jungle-run',
  park: 'falls-run',
  momentum: 'jungle-run',
  tricks: 'boss-run',
  look: 'falls-run',
  effects: 'jungle-run',
}

// The run ids contrabaseline knows (its RUNS table — kept in step by the
// check, which pins the map against this set and the plan validates against
// the recording dirs' own contents).
export const CONTRA_RUNS = ['jungle-run', 'falls-run', 'boss-run', 'roster-run', 'hangar-run', 'bridge-run', 'hull-run']

// Per-slug resolution (#13148): the recorder script and the maps. A slug with
// no entry is GRIND CITY — the default the module was born with.
export const RECORDER_BY_GAME = { contra: 'contrabaseline' }
export const QUALITY_RUN_BY_GAME = { contra: CONTRA_QUALITY_RUN }
export const RECORDER_RUNS_BY_GAME = { contra: CONTRA_RUNS }

export const recorderFor = (slug) => RECORDER_BY_GAME[slug] || 'grindbaseline'
export const qualityRunFor = (slug) => QUALITY_RUN_BY_GAME[slug] || QUALITY_RUN
export const recorderRunsFor = (slug) => RECORDER_RUNS_BY_GAME[slug] || RECORDER_RUNS

// The map's runs the recorder does not know — a config error the CLI dies on
// (and the check proves the refusal for BOTH shapes without spawning it).
export const unknownRuns = (qualityRun, recorderRuns) =>
  [...new Set(Object.values(qualityRun))].filter((r) => !recorderRuns.includes(r))

export const isoStamp = () => new Date().toISOString().replace(/[:.]/g, '-')

// scores.jsonl — one verdict per line; a malformed line is noise, not a crash.
export function readScores(root, slug) {
  const f = join(root, slug, 'scores.jsonl')
  if (!existsSync(f)) return []
  const out = []
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try { out.push(JSON.parse(line)) } catch { /* noise skipped */ }
  }
  return out
}

// flags.json (grindbaseline --flags writes it into the AFTER dir):
// {before, after, flags: {'<run>-<cam>': 'same-route'|'route-changed'|'missing-before'}}
export function readFlags(dir) {
  const f = join(dir, 'flags.json')
  try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return null }
}

// A run's route changed if EITHER of its camera recordings did — the judge's
// absolute leg (--route-changed) is the honest read of a moved route.
export function routeChangedForRun(flags, run) {
  if (!flags?.flags) return false
  return flags.flags[`${run}-judge`] === 'route-changed' || flags.flags[`${run}-game`] === 'route-changed'
}

// The comparison plan: per rubric quality, the run that shows it and the state
// the recording pair can support — compare (both sides carry the run), new
// (the current recording carries a run the champion never had: a new level —
// reported, never compared), gone (the champion had a run the current one
// lost), missing (the map names a run neither side carries — a config error
// the table says out loud). `qualityRun` is the squad's map (#13148) —
// QUALITY_RUN (grind-city) by default.
export function planComparison({ champDir, curDir, qualityRun = QUALITY_RUN }) {
  const champRuns = recordingRuns(champDir)
  const curRuns = recordingRuns(curDir)
  const qualities = QUALITIES.map((q) => {
    const run = qualityRun[q.key]
    const inChamp = champRuns.includes(run)
    const inCur = curRuns.includes(run)
    const state = inChamp && inCur ? 'compare' : inCur ? 'new' : inChamp ? 'gone' : 'missing'
    return { key: q.key, name: q.name, camera: q.camera, run, state }
  })
  return {
    champRuns,
    curRuns,
    qualities,
    runs: {
      compared: champRuns.filter((r) => curRuns.includes(r)),
      new: curRuns.filter((r) => !champRuns.includes(r)),
      gone: champRuns.filter((r) => !curRuns.includes(r)),
    },
  }
}

// The word a judge record states for its named quality — the same word the
// NAMED marker prints (#8294): the pair leg decides, the absolute leg reads
// its scores on a route-changed pair. The record is critic.mjs's own output.
export function wordOf(record) {
  if (!record) return "CAN'T TELL"
  return namedVerdictWord({
    pairVerdicts: record.pairVerdicts,
    absScores: record.absScores,
    target: record.target,
    routeChanged: !!record.routeChanged,
  })
}

// The ONE scores.jsonl line a replay appends — marked `champion`, never a
// slice verdict (the saturation rule reads PASS lines only). The cost fields
// ride the sum of the per-quality records, the way a verdict line rides its
// own calls, so the seat's spend stays countable.
export function championLine({ stamp, champSha, curSha, strictness, plan, words, records }) {
  const sum = (k) => records.reduce((a, r) => a + (r.meta?.[k] || 0), 0)
  const first = records.find((r) => r.meta)
  return {
    stamp,
    pr: null,
    head: curSha,
    verdict: 'CHAMPION',
    target: 'champion-replay',
    champion: true,
    championSha: champSha,
    strictness,
    words,
    runs: plan.runs,
    calls: sum('calls'),
    secs: +sum('secs').toFixed(1),
    promptTokens: sum('promptTokens'),
    completionTokens: sum('completionTokens'),
    machine: first?.meta?.machine ?? null,
    model: first?.meta?.model ?? null,
  }
}

// The table the goal issue carries (and the CLI prints): per quality BETTER /
// SAME / WORSE / CAN'T TELL since the squad formed, the run inventory, and —
// on its face — the WORSE law: any quality that reads WORSE than the champion
// goes to the top of the director's next gap list, or the next plan names what
// it would need (a new run, a new reference, a decision from Jon, unfocus).
export function buildTable({ game, stamp, champSha, curSha, plan, words }) {
  const pad = (s, n) => String(s).padEnd(n)
  const lines = [
    `CHAMPION REPLAY — ${game} @ ${stamp}`,
    `champion ${champSha} (the squad's formation commit) — current ${curSha}`,
    `${pad('quality', 18)} ${pad('run', 5)} word`,
  ]
  for (const q of plan.qualities) {
    // A compared quality states its word; a new/gone/missing run states the
    // state — the issue's law: a run the champion never had is reported `new`,
    // never compared, so it carries no word.
    const w = q.state === 'compare' ? (words[q.key] || '?') : q.state
    lines.push(`${pad(q.name, 18)} ${pad(q.run, 5)} ${w}`)
  }
  const r = plan.runs
  lines.push(`runs: compared ${r.compared.join(' ') || '—'} — new ${r.new.join(' ') || '—'} — gone ${r.gone.join(' ') || '—'}`)
  const worse = plan.qualities.filter((q) => words[q.key] === 'WORSE')
  if (worse.length) {
    lines.push(`WORSE since formation: ${worse.map((q) => `${q.name} (${q.run})`).join(', ')} — ${worse.length === 1 ? 'it goes' : 'they go'} to the top of the director's next gap list; the next plan names what it would need (a new run, a new reference, a decision from Jon, or unfocus).`)
  }
  return lines.join('\n')
}

// File the result: the per-quality records beside the verdicts, the ONE
// champion line appended to scores.jsonl, the table beside them, and the
// replay stamped into squad.json — every byte under the store root, through
// squadplan's helpers (the write law). Failures here are the CLI's to report;
// the functions above stay pure.
export function storeChampion({ root, slug, stamp, champSha, curSha, plan, words, records, table, squad }) {
  const dir = join(root, slug, 'verdicts', `champion-${stamp}`)
  mkdirSync(dir, { recursive: true })
  for (const r of records) writeFileSync(join(dir, `${r.__quality}.json`), JSON.stringify(r.record, null, 2))
  writeFileSync(join(dir, 'table.md'), table)
  const line = championLine({ stamp, champSha, curSha, strictness: records[0]?.record?.strictness ?? 'medium', plan, words, records: records.map((r) => r.record) })
  appendFileSync(join(root, slug, 'scores.jsonl'), JSON.stringify(line) + '\n')
  if (squad) {
    squad.championSha = champSha
    squad.championLast = stamp
    squad.championWords = words
    // writeSquadJson takes the SQUAD dir (store root + slug) — the same path
    // readSquadJson reads; the write law holds (every byte under the root).
    writeSquadJson(join(root, slug), squad)
  }
  return { dir, line }
}

export { readSquadJson, writeSquadJson }
export { QUALITIES }

// Fixture helper for the check (and for a smoke run): a recording dir in the
// recorder's native layout, one tiny PNG per frame — the shape recordingRuns
// and the judge's sheet stage read. Exported so the check and any live smoke
// build the same fixture; it writes nothing outside the dir it is given.
// `judgeOnly` builds the SECOND recorder's shape (#13148): contrabaseline
// writes run-<id>-judge/ dirs and nothing else — no game camera.
export function mkFixtureRec(dir, runIds, { frames = 2, judgeOnly = false } = {}) {
  // A 1x1 PNG is enough for the plan leg; the judge leg composes sheets from
  // whatever frames the dirs carry (criticcheck's TINY_PNG, same idea).
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
  mkdirSync(dir, { recursive: true })
  for (const r of runIds) {
    for (const cam of judgeOnly ? ['judge'] : ['judge', 'game']) {
      const d = join(dir, `run-${r}-${cam}`)
      mkdirSync(d, { recursive: true })
      for (let i = 0; i < frames; i++) writeFileSync(join(d, `frame-${String(i).padStart(2, '0')}.png`), PNG)
    }
  }
  return dir
}

// Cleanup helper for sandboxed checks (never called by the CLI).
export function rmTree(dir) { try { rmSync(dir, { recursive: true, force: true }) } catch { /* best effort */ } }