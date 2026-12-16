#!/usr/bin/env node
// critic.mjs — the #7781 critic step, as a command a lane runs.
//
//   scripts/critic.mjs judge --before <rec-dir> --after <rec-dir>
//                            [--target "skater animation"] [--strictness low|medium|high]
//                            [--route-changed] [--reference <ref-dir>]
//                            [--pr <n>] [--post] [--store <squad-slug>]
//                            [--out <json>] [--provider omlx]
//                            [--only animation,board] [--runs 2]
//
//   scripts/critic.mjs score --sheets a.png,b.png,c.png
//                            [--quality "skater animation"] [--calls 3]
//
// `judge` is the critic step of #7781: for each quality in the rubric it asks
// the judge model (a fresh stateless call, no tools — the engine in
// scripts/lib/critic.mjs owns the recipe #7554 measured) to compare the
// before/after contact sheets, runs each pair twice with the order swapped,
// counts a verdict only when both runs agree, scores each sheet absolutely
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
// A third trusted CRITIC: REJECT posted on the PR escalates the slice's
// closing issue to Jon (`waiting-jon` + a CRITIC SEAT note) — #7781 item 8,
// done where the third reject is posted, not where a lane later reads the
// gate's warning.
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
import { execFileSync } from 'node:child_process'
import {
  QUALITIES, RUBRIC, pairQuestion, absoluteQuestion, pairCallParts, parseVerdict, parseScore,
  normalizeRun, runPairVerdict, applyPassRule, applyAbsoluteRule,
  resolveEndpoint, judgeCall, buildSheet, recordingFrames, formatVerdict,
  markerLine, postComment, pool,
} from './lib/critic.mjs'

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
  const strictness = arg('strictness', 'medium')
  if (!['low', 'medium', 'high'].includes(strictness)) die('--strictness must be low|medium|high')
  const routeChanged = has('route-changed')
  const refDir = arg('reference', '')
  const pr = arg('pr', '')
  const runs = Math.max(2, +arg('runs', 2))
  const only = arg('only', '').split(',').map((s) => s.trim()).filter(Boolean)
  const quals = QUALITIES.filter((q) => !only.length || only.includes(q.key) || only.includes(q.name))
  if (!quals.length) die(`--only matched no quality (${only.join(', ')})`)

  const ep = resolveEndpoint(arg('provider', 'omlx'))
  console.error(`critic: judge ${ep.model} on ${ep.machine} via ${ep.base} — ${quals.length} qualities, strictness ${strictness}${routeChanged ? ', route-changed (absolute only)' : ''}`)

  mkdirSync(OUT_DIR, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const sheetDir = join(OUT_DIR, `sheets-${stamp}`)
  mkdirSync(sheetDir, { recursive: true })

  // Frames per camera per side. A missing game camera falls back to the
  // judging frames and the verdict says the cameras were not split.
  const camSplit = existsSync(join(beforeDir, 'frames-game')) || existsSync(join(afterDir, 'frames-game'))
  const frames = {}
  for (const cam of ['judging', 'game']) {
    if (cam === 'game' && !camSplit) continue
    frames[cam] = {
      before: recordingFrames(beforeDir, cam),
      after: recordingFrames(afterDir, cam),
    }
    if (!frames[cam].before.length || !frames[cam].after.length) die(`no frames for camera "${cam}" (before: ${frames[cam].before.length}, after: ${frames[cam].after.length})`)
  }
  if (!frames.judging) die('no judging-camera frames')

  // Sheets: per camera per side, the two comparison words plus one neutral
  // sheet for the absolute leg (a stray NORTH on a single-sheet score would
  // re-import the pair framing #7554 buried).
  const sheets = {}
  const jobs = []
  for (const cam of Object.keys(frames)) {
    for (const side of ['before', 'after']) {
      for (const word of ['NORTH', 'SOUTH', '']) {
        const out = join(sheetDir, `${cam}-${side}-${word || 'abs'}.png`)
        jobs.push(buildSheet({ frames: frames[cam][side], word, out }).then((s) => { sheets[`${cam}|${side}|${word}`] = s.path }))
      }
    }
  }
  await Promise.all(jobs)
  console.error(`critic: ${jobs.length} sheets composed in ${sheetDir}`)

  const callMeta = { calls: 0, secs: 0, promptTokens: 0, completionTokens: 0, errors: 0 }
  const note = (r) => { callMeta.calls++; callMeta.secs = +(callMeta.secs + r.secs).toFixed(1); callMeta.promptTokens += r.promptTokens || 0; callMeta.completionTokens += r.completionTokens || 0; if (r.error) callMeta.errors++ }

  // Pair leg (#7554's recipe): per quality, `runs` calls — the order swaps
  // every run (run 0: NORTH=before, SOUTH=after; run 1 inverted; …). Both
  // sheets go in ONE call, named by the word printed on them.
  const pairVerdicts = {}
  const pairRuns = {}
  if (!routeChanged) {
    const pairJobs = []
    for (const q of quals) {
      const cam = q.camera
      const sBeforeN = sheets[`${cam}|before|NORTH`], sBeforeS = sheets[`${cam}|before|SOUTH`]
      const sAfterN = sheets[`${cam}|after|NORTH`], sAfterS = sheets[`${cam}|after|SOUTH`]
      for (let r = 0; r < runs; r++) {
        // run r even: NORTH=before SOUTH=after; odd: swapped (the order
        // swap #7554's agreement rule requires). The agreement rule reads
        // the first two runs; runs>2 keeps alternating for the record.
        const [nPath, sPath] = r % 2 === 0 ? [sBeforeN, sAfterS] : [sAfterN, sBeforeS]
        const order = r % 2 === 0 ? ['before', 'after'] : ['after', 'before']
        pairJobs.push({ q, r, order, nPath, sPath })
      }
    }
    const results = await pool(pairJobs, 3, async (j) => {
      const res = await judgeCall({ ep, parts: pairCallParts({ nPath: j.nPath, sPath: j.sPath, quality: j.q.name }) })
      note(res)
      return { ...j, ...res, answer: parseVerdict(res.text) }
    })
    for (const q of quals) {
      const mine = results.filter((x) => x.q.key === q.key).sort((a, b) => a.r - b.r)
      const firstTwo = mine.slice(0, 2).map((x) => ({ answer: x.answer, order: x.order, text: x.text }))
      const v = runPairVerdict(firstTwo)
      pairVerdicts[q.key] = { side: v.side }
      pairRuns[q.key] = mine.map((x) => ({ run: x.r, order: x.order, answer: x.answer, secs: x.secs, promptTokens: x.promptTokens, text: (x.text || x.error || '').slice(0, 400) }))
      console.error(`critic: ${q.key} -> ${v.side} (${mine.map((x) => x.answer).join('/')})`)
    }
  }

  // Absolute leg: one fresh call per sheet per quality (SCORE: N against the
  // rubric line). Fills the brief's SCORES lines, and IS the whole judgement
  // for route-changed pairs.
  const absScores = { before: {}, after: {} }
  const absJobs = []
  for (const q of quals) {
    for (const side of ['before', 'after']) {
      absJobs.push({ q, side, path: sheets[`${q.camera}|${side}|`] })
    }
  }
  const absResults = await pool(absJobs, 3, async (j) => {
    const parts = [
      { type: 'image_url', image_url: { url: `data:image/png;base64,${readB64(j.path)}` } },
      { type: 'text', text: absoluteQuestion(j.q.name) },
    ]
    const res = await judgeCall({ ep, parts, maxTokens: 600 })
    note(res)
    return { ...j, ...res, score: parseScore(res.text) }
  })
  for (const r of absResults) {
    absScores[r.side][r.q.key] = r.score
    console.error(`critic: abs ${r.q.key} ${r.side} -> ${r.score ?? 'cant'} (${r.secs}s)`)
  }

  // Pass rule.
  let rule
  if (routeChanged) {
    rule = applyAbsoluteRule({ absScores, target, strictness })
  } else {
    rule = applyPassRule({ pairVerdicts, absScores, target, strictness })
  }
  const targetKey = QUALITIES.find((q) => q.name === target || q.key === target)?.key || target
  const cantToJon = !routeChanged && (!pairVerdicts[targetKey] || pairVerdicts[targetKey].side === 'cant')
  const verdict = rule.pass ? 'PASS' : 'REJECT'

  // Gaps (#7781 item 6): ours vs the reference, biggest first, with the
  // burned-in time. No reference on file -> the verdict says so; the critic
  // lane pulls the reference per the squad config (never committed — public).
  let gaps = []
  if (refDir && existsSync(refDir)) {
    const refSheets = readdirSync(refDir).filter((f) => /\.png$/i.test(f)).sort()
    if (refSheets.length) {
      const ours = sheets[`judging|after|`]
      const parts = [
        { type: 'text', text: 'OURS:' },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${readB64(ours)}` } },
        { type: 'text', text: 'REFERENCE:' },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${readB64(join(refDir, refSheets[0]))}` } },
        { type: 'text', text: 'Same run, ours and the reference. Name the three biggest gaps between ours and the reference, biggest first. For each gap one line: what you see in ours, what you see in the reference, and the burned-in time (m:ss.cc) where it shows. Score how good it is, never how alike it looks.' },
      ]
      const res = await judgeCall({ ep, parts, maxTokens: 500 })
      note(res)
      gaps = (res.text || '').split('\n').map((l) => l.trim()).filter((l) => /^\d+[.)]/.test(l)).slice(0, 3)
      if (!gaps.length && res.text) gaps = [res.text.split('\n').slice(0, 3).join(' ')]
    }
  }

  const meta = { ...ep, ...callMeta, machine: ep.machine }
  const body = formatVerdict({ verdict, pairVerdicts, absScores, target, strictness, routeChanged, gaps, meta, cantToJon })
  if (!camSplit) body += '\n\nnote: single-camera recording — the game-camera qualities judged from the judging camera (the recorder #7780 splits them).'

  let headSha = ''
  if (pr) {
    try { headSha = execFileSync('gh', ['pr', 'view', String(pr), '--json', 'headRefOid', '--jq', '.headRefOid'], { encoding: 'utf8' }).trim() } catch { /* marker falls back to unknown */ }
  }
  const posted = pr && has('post') ? markerLine(verdict, headSha) + '\n\n' + body : null

  const out = arg('out', join(OUT_DIR, `verdict-${stamp}.json`))
  const record = {
    stamp, verdict, target, strictness, routeChanged, cantToJon,
    pairVerdicts, pairRuns, absScores, gaps, meta, headSha: headSha || null, pr: pr || null,
    body: posted || body,
  }
  writeFileSync(out, JSON.stringify(record, null, 2))
  console.log('')
  console.log(posted ? markerLine(verdict, headSha) : '')
  console.log(body)
  console.log('')
  console.error(`critic: verdict ${verdict} — ${callMeta.calls} calls, ${callMeta.secs}s, ${callMeta.promptTokens} prompt tokens on ${ep.machine}; record: ${out}`)
  if (posted) {
    postComment({ pr, body: posted })
    console.error(`critic: verdict posted on PR #${pr} (the merge gate reads the marker)`)
  }

  // --store (#7941): file the verdict where the squad keeps its record —
  // JSON + sheets per head, one scores.jsonl line with the cost (seconds,
  // tokens, machine, model). Fail-open: a filing trouble never changes the
  // verdict's exit code.
  const slug = arg('store', '')
  const storeRoot = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')
  if (slug) {
    try {
      const dir = join(storeRoot, slug, 'verdicts', headSha || 'no-head')
      mkdirSync(dir, { recursive: true })
      copyFileSync(out, join(dir, `verdict-${stamp}.json`))
      for (const f of readdirSync(sheetDir)) if (/\.png$/i.test(f)) copyFileSync(join(sheetDir, f), join(dir, f))
      appendFileSync(join(storeRoot, slug, 'scores.jsonl'), JSON.stringify({
        stamp, pr: pr ? Number(pr) : null, head: headSha || null, verdict, target, strictness,
        routeChanged, cantToJon, calls: callMeta.calls, secs: callMeta.secs,
        promptTokens: callMeta.promptTokens, completionTokens: callMeta.completionTokens,
        machine: ep.machine, model: ep.model,
      }) + '\n')
      console.error(`critic: stored under ${dir} — ${slug}/scores.jsonl updated`)
    } catch (e) {
      console.error(`critic: --store failed (${String(e.message).split('\n')[0]}) — the verdict stands, the record is not filed`)
    }
  }

  // Third-reject rule (#7781 item 8, #7941): a trusted CRITIC: REJECT posted
  // here is counted on the PR; at three the slice's closing issue(s) go to
  // Jon — `waiting-jon` label + one CRITIC SEAT note. The note says CRITIC
  // SEAT, never bare CRITIC: — the merge gate's marker regex must not read
  // prose. Fail-open like the store: escalation trouble never changes the
  // exit code, and the gate still blocks the merge on the REJECT itself.
  if (posted && verdict === 'REJECT') {
    try {
      const repo = process.env.REPO || 'jalfern/retrogames'
      const comments = JSON.parse(execFileSync('gh', ['api', `repos/${repo}/issues/${pr}/comments`, '--jq', '[.[] | {body, author_association}]'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
      const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])
      const rejects = comments.filter((c) => TRUSTED.has((c.author_association || '').toUpperCase()) && /^\s*CRITIC:\s*REJECT\b/i.test(c.body || '')).length
      if (rejects >= 3) {
        const [owner, name] = repo.split('/')
        const q = 'query($owner:String!,$name:String!,$num:Int!){repository(owner:$owner,name:$name){pullRequest(number:$num){closingIssuesReferences(first:10){nodes{number}}}}}'
        const res = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${q}`, '-F', `owner=${owner}`, '-F', `name=${name}`, '-F', `num=${pr}`], { encoding: 'utf8' }))
        const issues = res?.data?.repository?.pullRequest?.closingIssuesReferences?.nodes || []
        const note = [
          'CRITIC SEAT: three trusted `CRITIC: REJECT` verdicts on this slice — it is not moving at this bar.',
          '',
          `PR #${pr} (head ${headSha.slice(0, 7) || 'unknown'}), target "${target}", strictness ${strictness}.`,
          `The sheets and the verdict record live under ${storeRoot}/${slug || '<squad>'}/verdicts/${headSha || 'no-head'}/.`,
          '',
          'Escalating per #7781 item 8 / #7941: the lane takes another slice. Labeling `waiting-jon`.',
        ].join('\n')
        for (const it of issues) {
          try { execFileSync('gh', ['issue', 'edit', String(it.number), '--add-label', 'waiting-jon'], { encoding: 'utf8' }) } catch { /* label may already be on it */ }
          try { execFileSync('gh', ['issue', 'comment', String(it.number), '--body-file', '-'], { input: note, encoding: 'utf8' }) } catch { /* noted below */ }
          console.error(`critic: third reject — issue #${it.number} labeled waiting-jon and noted`)
        }
        if (!issues.length) console.error('critic: third reject — no closing issue found on the PR; nothing to escalate (the gate still blocks the merge)')
      }
    } catch (e) {
      console.error(`critic: third-reject escalation failed (${String(e.message).split('\n')[0]}) — the gate still blocks the merge`)
    }
  }

  if (cantToJon && !rule.pass) console.error("critic: CAN'T TELL on the target — not a pass; it goes to Jon with the sheets (#7781 item 5)")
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
  const ep = resolveEndpoint(arg('provider', 'omlx'))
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

if (cmd === 'judge') await judge()
else if (cmd === 'score') await score()
else { console.error('usage: critic.mjs judge|score [see header]'); process.exit(2) }