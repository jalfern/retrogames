// critic.mjs — the judging engine of the #7781 critic step.
//
// A seat, not a hat: one lane that takes no build work from any squad sees
// only the result and the reference, never the plan, and never judges work
// its own lane built. This file is the executable half of that seat — the
// brief and rubric it serves live in docs/forge/critic-brief.md (Jon's
// hand-written text; the forge never edits it).
//
// The recipe is #7554's, binding (#7554 measured it, #7781's body carries
// it; where Jon's brief and the issue body differ on mechanics, the body
// wins):
//
//   - sheets, not video (video scored 7/12 at six times the tokens) and not
//     raw number tables (5/12);
//   - judging-camera sheets for animation, board, tricks and effects;
//     game-camera sheets for camera, park, look and momentum;
//   - never ask for a letter first: ask for the description first, then the
//     verdict, and name the sheets by a word printed ON the sheet (NORTH /
//     SOUTH), not by position;
//   - one fresh stateless call per verdict, no tools by construction (the
//     API path has no file tools to improvise with — #7511 round 3);
//   - run each pair twice with the order swapped; a verdict counts only if
//     both runs agree, otherwise it is "can't tell" (#9707 generalizes the
//     agreement to a strict majority of N swapped runs — the judge's default
//     is now 4; a majority of two IS the two-run unanimity, so 2-run calls
//     behave exactly as before);
//   - route-changed pairs are judged on absolute quality only (each sheet
//     against the rubric line), and the verdict says so;
//   - the pass rule (#8522, Jon 2026-12-17 — "that rule is clearly too
//     strict. Relax it."): the critic ADVISES more than it blocks. It blocks
//     a merge ONLY when something a player sees got WORSE (a quality reads
//     below its before recording). BETTER, SAME and "can't tell" PASS with
//     the critic's note attached, so Jon can read what it thought;
//     BETTER/SAME/WORSE is still recorded on every verdict
//     (namedVerdictWord) so the trend stays visible. The strictness dial no
//     longer changes the decision — it rides the record and the verdict for
//     the trend (#8521 set the squad to low before this law; the dial stays
//     a config field, not a wall). A slice that names no run — or a run the
//     recording does not carry — is JUDGED on the standard recorded runs at
//     the low bar with a note, never refused before a judge call
//     (scripts/critic.mjs).
//   - the squad exhibit set (#13356): the judged quality set is squad-aware —
//     scripts/squads/<slug>.json may name the qualities its game can exhibit
//     ("qualities"); the judge asks only those, and a quality outside the set
//     can never block. No config / no field = the standard eight judge exactly
//     as before (the brief's GRIND CITY rubric is the default set; the brief
//     itself is Jon's verbatim text and is never edited — the fix is the
//     engine's routing, not the rubric law).
//
// Judge calls go to an OpenAI-compatible endpoint (oMLX). The key is read
// from ~/.config/opencode/opencode.json (the same source the launch scripts
// re-sync from) and is NEVER logged; CRITIC_URL / CRITIC_KEY / CRITIC_MODEL
// override. The default provider is `omlx` — the local machine's own oMLX,
// which serves the judge model on the Studios (#7554 judged on an M5
// Studio's oMLX; #7781 asks for M5 Studio preference).
//
// Every call is timed and its usage recorded: seconds and tokens per slice
// verdict, and the machine that served the judge, ride along in the verdict
// JSON and the posted comment (#7781 "Done when").

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, resolve, dirname, extname, basename } from 'node:path'
import { hostname } from 'node:os'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { launchChrome } from './chromeboot.mjs'
import { scrub } from './scrub.mjs'
import { parseSquadFile } from './squads.mjs'

// The eight rubric qualities, in the brief's order, with the short keys the
// verdict format uses and the camera that may judge each (#7781 item 2).
export const QUALITIES = [
  { key: 'animation', name: 'skater animation', camera: 'judging' },
  { key: 'board', name: 'board', camera: 'judging' },
  { key: 'camera', name: 'camera', camera: 'game' },
  { key: 'park', name: 'park', camera: 'game' },
  { key: 'momentum', name: 'speed and momentum', camera: 'game' },
  { key: 'tricks', name: 'tricks and combos', camera: 'judging' },
  { key: 'look', name: 'look', camera: 'game' },
  { key: 'effects', name: 'feedback effects', camera: 'judging' },
]

// #13356: the squad's EXHIBIT SET — the qualities the squad's game can actually
// exhibit. The engine's eight are the brief's GRIND CITY rubric (docs/forge/
// critic-brief.md — Jon's verbatim text, never edited); routing a squad to its
// own set is the engine's job, not the brief's. A CONTRA slice — a run-and-gun
// with no skater, no board, no park, no tricks — was judged on all eight
// (#13220: animation 2->1, board 5->1 REJECTed a draw-only slice whose NAMED
// quality read CAN'T TELL) because the engine asked the judge about categories
// the recording cannot exhibit: the pair leg's "On skater animation, describe
// what differs" over frames with no skater in them is category noise, and
// noise that reads WORSE blocks a slice #8522 says passes. The #8828/#11246
// family already reads a quality the evidence cannot show as `same` rather
// than `worse`; this is the same reading one level up — the question is never
// asked where the category cannot exist.
//
// The set rides the squad config (scripts/squads/<slug>.json "qualities", the
// structural law in lib/squads.mjs). Fail-closed where the squad is unknown:
// no config file or no "qualities" field -> null -> the standard eight judge
// exactly as before. A config that EXISTS but is malformed (bad JSON, unknown
// quality key, empty set) THROWS — the fire fails loudly with nothing posted,
// nothing stored, nothing merged: an ambiguous exhibit set never guesses, and
// silently falling back to the eight would reproduce the very defect this
// fixes. Quality NAMES are accepted beside keys (the verdict format uses both)
// and resolve to keys.
const LIB_DIR = dirname(fileURLToPath(import.meta.url))
export function squadExhibitKeys(slug, opts = {}) {
  const s = String(slug || '').trim()
  if (!s) return null
  const dir = opts.squadsDir || join(LIB_DIR, '..', 'squads')
  const file = join(dir, `${s}.json`)
  if (!existsSync(file)) return null // no config: the standard eight (fail-closed)
  let obj
  try {
    obj = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    throw new Error(`#13356: ${file} is not valid JSON (${String(e.message).split('\n')[0]}) — fix the squad config; an ambiguous exhibit set never judges`)
  }
  let squad
  try {
    squad = parseSquadFile(obj, file)
  } catch (e) {
    throw new Error(`#13356: ${e.message}`)
  }
  if (squad.qualities == null) return null // no field: the standard eight judge
  const keys = []
  for (const q of squad.qualities) {
    const hit = QUALITIES.find((x) => x.key === q || x.name === q)
    if (!hit) throw new Error(`#13356: ${file} names quality "${q}", which is not one of the eight rubric qualities (${QUALITIES.map((x) => x.key).join(', ')}) — an unknown exhibit never guesses`)
    if (!keys.includes(hit.key)) keys.push(hit.key)
  }
  if (!keys.length) throw new Error(`#13356: ${file}'s "qualities" resolved to nothing — name at least one quality`)
  return keys
}

// The rubric lines (docs/forge/critic-brief.md — Jon's table; copied for the
// absolute-scored legs, which ask each sheet against its own line).
export const RUBRIC = {
  'skater animation': { five: 'Moves like a person: weight shifts, knees bend on landing, poses flow into each other', fail: 'Stiff or sliding poses, snapping between them' },
  'board': { five: 'Board and feet stay connected; flips, grinds and landings read clearly', fail: 'Board floats, or clips through rails and feet' },
  'camera': { five: 'Follows smoothly, shows where the skater is heading, never under the park or inside a wall', fail: 'Jitter, clipping, losing the skater' },
  'park': { five: 'Clear lines to skate, plenty to do, ramps and edges readable at speed', fail: 'Flat empty stretches, geometry that is hard to read' },
  'speed and momentum': { five: 'Speed builds and carries, and the scene sells it', fail: 'Constant speed, no sense of motion' },
  'tricks and combos': { five: 'Many kinds of trick, each one readable and distinct; tricks chain into a line; rails and grinding are a real part of it', fail: 'A handful of tricks that look alike; nothing links; rails are decoration' },
  'look': { five: 'The park and the world around it look made with care: materials, lighting, depth, a style of its own', fail: 'Flat lo-fi surfaces, empty backdrop, looks like every other game on the shelf' },
  'feedback effects': { five: 'The game answers what you do: sparks on a grind, dust on landing, the score popping, the screen reacting to a big trick', fail: 'Tricks land with nothing happening on screen' },
}

// The question per quality, verbatim from #7781's body (it carries what
// #7554 measured): description first, then the verdict; the sheets are named
// by the word printed on them, never by position.
export const pairQuestion = (quality) =>
  `These are the same run before and after one change. On ${quality}, describe what differs. Then answer: NORTH better, SOUTH better, or SAME.`

export const absoluteQuestion = (quality) => {
  const r = RUBRIC[quality] || { five: 'holds up next to the reference', fail: 'broken' }
  return `Score this sheet 1 to 5 on ${quality}. A 5 looks like: ${r.five}. A common failure: ${r.fail}. Answer on the last line, exactly: SCORE: N`
}

// The pair call's parts: the two sheets and the question — and NOTHING else.
// Each sheet names itself by the word printed on it (#7554: never by
// position), so no text anchor precedes the images. The first replay ran with
// "Sheet NORTH:" / "Sheet SOUTH:" anchors and the judge answered the
// last-mentioned option word on the weak pair (frozen: 0/3 units, SOUTH both
// orders); with the printed word doing the naming and no anchor priming, the
// same pairs read 3/3. The anchor is not in the recipe; the printed word is.
export function pairCallParts({ nPath, sPath, quality }) {
  return [
    { type: 'image_url', image_url: { url: `data:image/png;base64,${readFileSync(nPath).toString('base64')}` } },
    { type: 'image_url', image_url: { url: `data:image/png;base64,${readFileSync(sPath).toString('base64')}` } },
    { type: 'text', text: pairQuestion(quality) },
  ]
}

// Verdict parsing (#7554's binding miss: the judge described the damage
// correctly and then named the wrong clip — the description comes first, so
// the LAST verdict-shaped mention in the text is the answer; earlier mentions
// inside the description do not count).
export function parseVerdict(text) {
  if (!text) return null
  const re = /(NORTH|SOUTH)\s+(?:is\s+)?better|(?:is\s+)?\bSAME\b/gi
  let last = null, m
  while ((m = re.exec(text))) last = m
  if (!last) return null
  const w = last[0].toUpperCase()
  if (w.includes('NORTH')) return 'NORTH'
  if (w.includes('SOUTH')) return 'SOUTH'
  return 'SAME'
}

// Format (a) — #7554's exact question and labels as that report ran them
// (the 10/12 eye leg): two sheets presented POSITIONALLY (first image = A,
// second = B), the sheets carrying no printed word, the order shuffled per
// run. Jon's #7836 answer: the replay runs BOTH formats and reports both
// tallies; if (a) clears the bar and (b) does not, the engine goes back to
// (a). Quality defaults to the replay's ('skater animation' — verbatim).
export const pairQuestionA = (quality = 'skater animation') =>
  `A and B are the same run. One of them may have a damaged ${quality}. Answer A, B or NEITHER, then one line on what you see.`

export function pairCallPartsA({ firstPath, secondPath, quality = 'skater animation' }) {
  return [
    { type: 'image_url', image_url: { url: `data:image/png;base64,${readFileSync(firstPath).toString('base64')}` } },
    { type: 'image_url', image_url: { url: `data:image/png;base64,${readFileSync(secondPath).toString('base64')}` } },
    { type: 'text', text: pairQuestionA(quality) },
  ]
}

// Format (a) parsing: #7554's scoring strips punctuation ("B," = B) — the
// FIRST token is the answer, the description follows it.
export function parseVerdictA(text) {
  if (!text) return null
  const m = text.trim().match(/^([A-Za-z]+)/)
  if (!m) return null
  const w = m[1].toUpperCase()
  if (w === 'A' || w === 'B' || w === 'NEITHER') return w
  return null
}

export function parseScore(text) {
  if (!text) return null
  const re = /SCORE:\s*([1-5])\b/gi
  let last = null, m
  while ((m = re.exec(text))) last = m
  return last ? Number(last[1]) : null
}

// Normalize one run's answer to the physical recording: the run knows which
// clip sat NORTH and which SOUTH.
export function normalizeRun(answer, order) {
  // order = [northClip, southClip], each 'before' or 'after'
  if (answer === 'NORTH') return order[0]
  if (answer === 'SOUTH') return order[1]
  if (answer === 'SAME') return 'same'
  return null
}

// #8828: qualities whose pixels ARE the simulation. When the before/after
// sim traces are byte-identical the presentation cannot differ for these, so
// a judge letter naming a side is incoherent and reads `same` (note rides the
// record) — the sheets are not trusted for these qualities when the sim is
// identical. Sheet-bound qualities keep judging on their sheets.
export const SIM_BOUND_QUALITIES = ['effects', 'momentum']

// #8828 path 1: the description-first text declares the two clips identical
// while the letter names a side. Conservative by construction: a subject
// (clip/run/recording) and an identity word in one sentence, with a negation
// guard ("clips are not identical" is NOT a declaration). The 116dbac lesson:
// a confabulating judge never says "identical" — that case is carried by the
// sim-trace comparison in the judge (simTracesIdentical), not by this regex.
const SAME_DECLARED_RE = /\b(?:both\s+)?(?:clips?|runs?|recordings?)\b([^.\n]{0,80}?)\b(?:identical|the\s+same|no\s+difference)\b/i
export function sameDeclared(text) {
  const m = typeof text === 'string' ? text.match(SAME_DECLARED_RE) : null
  if (!m) return false
  // "the clips are not identical" / "runs are never the same" — negated.
  return !/\b(?:not|never|n't)\b/i.test(m[1])
}

// The agreement rule (#7554's recipe, #7781 item 3): swapped runs, normalized
// to the physical side; a verdict counts only if the runs agree, otherwise
// "can't tell". #9707 generalizes agreement from "both of two" to "most of
// N": a verdict counts only on a STRICT MAJORITY of the swapped runs naming
// the same physical side; no strict majority is "can't tell". At temp 0 the
// blocking letter on unchanged evidence is a coin flip (continuous batching),
// and two-run unanimity let aligned confabulation REJECT — #9598's stuck
// fire blocked `effects` because both swapped runs happened to name the same
// fabricated side while the judge described the camera under it. Under the
// majority rule a first fire's reading is already noise-filtered; 2-run calls
// behave exactly as before (a majority of two IS unanimity). #8828 adds two
// honest downgrades on top of the winning side — opts.simIdentical with a
// sim-bound qualityKey, or every run's text declaring identity while the
// letters name a side — and #10593 a third: opts.evidenceIdentical, the
// evidence twin (identical pair sheets — bytes, or pixels within the ledger's
// tolerance — downgrade a directional name on
// ANY quality). All read `same` with a note instead of blocking a merge.
export function runPairVerdict(runResults, opts = {}) {
  const sides = runResults.map((r) => normalizeRun(r.answer, r.order))
  if (!sides.length) return { side: 'cant', sides }
  // Tally the votes. An unparseable run votes 'cant' — it is never dropped
  // (#7554: an unparseable run is a can't-tell), so a majority must clear
  // the cant votes too.
  const tally = { before: 0, after: 0, same: 0, cant: 0 }
  for (const s of sides) tally[s ?? 'cant']++
  const n = sides.length
  let winner = null, wins = 0
  for (const k of ['before', 'after', 'same', 'cant']) {
    if (tally[k] * 2 > n && tally[k] > wins) { winner = k; wins = tally[k] }
  }
  if (!winner || winner === 'cant') return { side: 'cant', sides }
  if (opts.simIdentical && SIM_BOUND_QUALITIES.includes(opts.qualityKey)) {
    return { side: 'same', sides, note: `sim traces byte-identical — the judge named ${winner}, which cannot differ; reads same (#8828)` }
  }
  // #10593: evidence-level identity — the pair leg judges the composed
  // sheets themselves. When every sheet of the camera is identical across
  // the two sides — byte-identical on a re-fire, or pixel-identical within
  // the ledger's tolerance on a fresh recording (captures are never
  // byte-identical across sessions) — the judge was shown the same evidence
  // on every call, so a DIRECTIONAL name cannot differ from same on ANY
  // quality (sheet-bound included): read same with a note. The evidence
  // twin of #8828's trace override, which covers sim-bound qualities only.
  // Honest skip: any sheet missing, unmeasurable or differing -> the caller
  // passes false/undefined.
  if (opts.evidenceIdentical && (winner === 'before' || winner === 'after')) {
    return { side: 'same', sides, note: `pair evidence identical — bytes, or pixels within the ledger's tolerance; the judge named ${winner}, which cannot differ; reads same (#10593)` }
  }
  if (winner !== 'same' && runResults.every((r) => sameDeclared(r.text))) {
    return { side: 'same', sides, note: `every text declares the clips identical while the letters name ${winner} — incoherent; reads same (#8828)` }
  }
  return { side: winner, sides }
}

// The pass rule (#8522, Jon 2026-12-17): the critic advises more than it
// blocks. It blocks a merge ONLY when something a player sees got WORSE — a
// quality whose after recording reads below its before (side 'before').
// BETTER, SAME and "can't tell" all pass; the note rides the verdict
// (formatVerdict), and BETTER/SAME/WORSE is recorded on every verdict
// (namedVerdictWord) so the trend stays visible. The strictness dial and
// gapsClosed no longer change the decision — they ride the record for the
// trend (#8521 set the squad's dial to low before this law; the dial stays
// a config field, not a wall).
// pairVerdicts: quality key -> { side } where side is 'before' | 'after' |
// 'same' | 'cant' (which recording is BETTER on that quality).
// absScores is accepted for the record but NEVER read here — the pair leg
// is the decision (#7995 item 6; the 1–5 numbers are unverified until
// #7511's stability leg closes).
// exhibited (#13356): the squad's exhibit-set keys, or null (the standard
// eight). A quality outside the set never blocks — defense in depth for a read
// that somehow rides the record (the judge's routing never asks about it, so
// this stands for hand-filed records and any future caller). The conservative
// read (judge everything, block on anything worse) stands where the set is
// unknown.
export function applyPassRule({ pairVerdicts, absScores, target, strictness = 'medium', gapsClosed = false, exhibited = null }) {
  const reasons = []
  for (const q of QUALITIES) {
    const v = pairVerdicts[q.key]
    if (!v) continue
    if (exhibited && !exhibited.includes(q.key)) continue // #13356: cannot exhibit, cannot block
    if (v.side === 'before') reasons.push(`${q.name} went DOWN (before is better)`)
  }
  return { pass: reasons.length === 0, reasons }
}

// #11246: cross-leg coherence — the pair leg and the absolute leg are the
// SAME fire's two readings of the SAME evidence. #8522 blocks a merge ONLY
// when something a player sees got WORSE, and the pair leg's 'before' is that
// reading (#7995 item 6: applyPassRule never reads absScores — the pair leg
// decides). But when the same fire's absolute leg does NOT score the quality
// lower on the after recording — it scores it HIGHER, or EQUAL — the two
// readings do not cohere: "went WORSE" is then not proven, and an unproven
// block is exactly the stuck gauge #8853 exists to stop (Jon on #8855: "we
// have to be careful about getting stuck blocking something and letting the
// workers keep trying and failing"). The #11769 record is the instance: all
// four swapped board runs answered BEFORE on camera-angle reasoning while the
// same verdict's absolute leg scored board 1->5 — the instrument arguing with
// itself, and the merge blocked on the argument. #12330 widened this to the
// EQUAL case: PR #12313 (slice #12293) REJECTed twice on pair-leg reads the
// hue-only diff cannot produce, the second at an effects 1->1 absolute against
// a pair BEFORE — one reading saw a regression, the other saw no change, and
// the merge blocked on the split.
//
// The #8828 family's answer applies: incoherent signals downgrade to `same`
// with the contradiction on the record — never block on incoherence. This is
// a coherence gate, NOT the absolute leg overriding the pair leg: the pair
// leg still decides whenever the legs agree, and only an incoherent pair
// cancels — a missing score, or a same-direction score (the absolute leg ALSO
// scores the quality lower, so both readings say WORSE), never downgrades (the
// conservative read stands where the legs agree; honest skip, never assumed).
// An equal score now joins the direct opposition as incoherent (#12330): the
// absolute leg saw no change, so "worse" is one leg of a split reading, not
// proven (#8522). The raw pair read rides the record (rawSide) and the run
// texts stay in pairRuns: the contradiction is shown on the face of the
// verdict, never hidden.
// applyPassRule is untouched — it still never reads absScores; the downgrade
// happens here, on the pair verdicts, before the rule runs.
export function legContradictions(pairVerdicts, absScores) {
  const out = {}
  for (const [q, v] of Object.entries(pairVerdicts || {})) {
    if (!v || v.side !== 'before') continue
    const b = absScores?.before?.[q]
    const a = absScores?.after?.[q]
    if (b == null || a == null || a < b) continue
    out[q] = `pair leg said BEFORE better, but the absolute leg on the same fire scored ${q} ${b}->${a} — it did not score the quality lower, so the two readings of the same evidence contradict; "went WORSE" is unproven and only proven-worse blocks (#8522) — reads same (#11246, widened #12330)`
  }
  return out
}

// Apply the #11246 coherence downgrade to a fire's pair verdicts, in place.
// A contradicted blocking read becomes { side: 'same', rawSide: 'before',
// note } — the record, the ledger's blocking signature (blockingSet reads the
// filed pairVerdicts) and formatVerdict all read the instrument's actual
// conclusion. Returns the downgraded quality keys. Route-changed pairs are
// judged on the absolute leg alone — there is no pair read to contradict, and
// the caller skips them.
export function applyLegCoherence(pairVerdicts, absScores) {
  const contradicted = legContradictions(pairVerdicts, absScores)
  const downgraded = []
  for (const [q, note] of Object.entries(contradicted)) {
    pairVerdicts[q] = { side: 'same', rawSide: 'before', note }
    downgraded.push(q)
  }
  return downgraded
}

// Absolute-scored pass rule for route-changed pairs (#7554's recipe does not
// apply — the route moved, so only each sheet against the rubric line counts).
// #8522: the same relaxation — it blocks ONLY on a quality that went DOWN.
// exhibited: the #13356 squad exhibit set (same defense-in-depth as the pair
// rule — the abs leg never scores a quality outside it; this stands for any
// record that carries one).
export function applyAbsoluteRule({ absScores, target, strictness = 'medium', exhibited = null }) {
  const reasons = []
  for (const q of QUALITIES) {
    const b = absScores.before?.[q.key]
    const a = absScores.after?.[q.key]
    if (b == null || a == null) continue
    if (exhibited && !exhibited.includes(q.key)) continue // #13356: cannot exhibit, cannot block
    if (a < b) reasons.push(`${q.name} went DOWN (${b} -> ${a})`)
  }
  return { pass: reasons.length === 0, reasons, absolute: true }
}

// #8294: the word the verdict states for the NAMED quality — what the named
// run shows between the two recordings. The pair leg decides (which
// recording is better on the target); the absolute leg (route-changed) reads
// its scores; "can't tell" when the target was never judged. #8522 keeps
// the word on EVERY verdict (BETTER / SAME / WORSE recorded so the trend is
// visible) — it no longer decides the pass; only a WORSE quality blocks.
export function namedVerdictWord({ pairVerdicts, absScores, target, routeChanged }) {
  const targetKey = QUALITIES.find((q) => q.name === target || q.key === target)?.key || target
  if (routeChanged) {
    const b = absScores?.before?.[targetKey], a = absScores?.after?.[targetKey]
    if (b == null || a == null) return "CAN'T TELL"
    return a > b ? 'BETTER' : a < b ? 'WORSE' : 'SAME'
  }
  const side = pairVerdicts?.[targetKey]?.side
  if (side === 'after') return 'BETTER'
  if (side === 'before') return 'WORSE'
  if (side === 'same') return 'SAME'
  return "CAN'T TELL"
}

// ------------------------------------------------------- cross-fire ledger
//
// #8853: the pair leg's agreement rule (#7554) checks two swapped runs WITHIN
// one fire, but nothing checked fires against each other — and the store shows
// what that cost. PR #8747's five REJECTs blocked five different signatures
// (animation, animation, camera+look, effects, look) on sheets lane a measured
// near-identical (mean abs diff 2.945/255, delta confined to background
// bands); #9385 fired twice at the SAME head four minutes apart and blocked a
// different quality each time; #9410 took three REJECTs across three heads.
// At temp 0 the blocking letter on an unchanged sheet is a coin flip (the
// judge is non-deterministic via continuous batching — lane a's flip
// reproduction), so a gauge that rotates its block across near-identical
// evidence is one unstable instrument reading noise, and every rejection sent
// the worker to chase a different phantom (Jon on #8855: "we have to be
// careful about getting stuck blocking something and letting the workers keep
// trying and failing").
//
// The ledger's answer is bounded retries on MEASURED evidence, not a bypass:
// the verdict stays REJECT and the gate keeps blocking; what changes is that a
// second-or-later REJECT on substantially identical evidence says
// CRITIC-STUCK — do not re-record on this evidence, take another slice
// (#8522 item 3) — and files the ledger on a critic-health issue so the
// instrument failure is tracked apart from slice quality. The materiality
// measurement (the pixels, not the judge's mood and not the worker's intent)
// is the "material reason to expect a different outcome" test: unchanged
// evidence refuses the spin; changed evidence resets the ledger and the fresh
// judgment stands alone. Fail-open everywhere: an unreadable store or an
// unmeasured sheet never trips — the gate's conservative read stands.

// The qualities a fire judged WORSE — the blocking signature. A REJECT exists
// only when this is non-empty (#8522's pass rule blocks only on side 'before').
export function blockingSet(pairVerdicts) {
  return Object.keys(pairVerdicts || {})
    .filter((k) => pairVerdicts[k] && pairVerdicts[k].side === 'before')
    .sort()
}

// #8853: the PR's filed verdict history from the squad store — every verdict
// record whose `pr` matches, oldest first. Fail-open: an unreadable or absent
// store reads as empty history (today's behaviour), never a new failure mode.
// Zero-call fire failures never reach the store (#8462 exits before filing);
// the fireFailed filter is defence in depth for hand-filed records.
export function readPrVerdictHistory(storeRoot, slug, pr) {
  const out = []
  try {
    const root = join(storeRoot, slug, 'verdicts')
    if (!existsSync(root)) return out
    const prNum = Number(pr)
    for (const headDir of readdirSync(root)) {
      const d = join(root, headDir)
      let files
      try { files = readdirSync(d).filter((f) => /^verdict-.*\.json$/.test(f)) } catch { continue }
      for (const f of files) {
        let rec
        try { rec = JSON.parse(readFileSync(join(d, f), 'utf8')) } catch { continue }
        if (rec.fireFailed || rec.pr == null || Number(rec.pr) !== prNum) continue
        out.push({
          stamp: String(rec.stamp || ''), head: String(rec.headSha || headDir || '').toLowerCase(),
          dir: d, file: f, verdict: String(rec.verdict || '').toUpperCase(),
          blocking: blockingSet(rec.pairVerdicts),
        })
      }
    }
  } catch { /* fail-open: empty history */ }
  return out.sort((a, b) => a.stamp.localeCompare(b.stamp))
}

// #8853: the sheet-pixel materiality between two fires — the percent of pixels
// that differ beyond a per-channel tolerance (encoding noise), the filmstrip's
// jitter convention applied across fires instead of within one. Sheets are
// composed by the same builder at the same geometry, so identical evidence
// composes identical dimensions; a dimension mismatch IS a material change
// (the layout moved). Fail-open: anything unmeasurable returns null and
// stuckAssess never trips on null — a stuck finding needs proof, never a guess.
export const SHEET_STUCK_DIFF_PCT = Number(process.env.CRITIC_STUCK_DIFF_PCT || 1)
const SHEET_DIFF_TOL = 12

const pngDims = (buf) => {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20)
  return w && h ? { w, h } : null
}

// #8853: batch sheet diff — ONE Chrome for all pairs (a fire may block
// qualities on both cameras; spinning Chrome per pair would tax every reject).
// Per pair: missing sheet -> null (unmeasured), dimension mismatch -> 100 (the
// layout moved = material), else the percent of pixels differing beyond the
// tolerance. Fail-open: a pair Chrome cannot decode is null, never a guess.
export async function sheetDiffPctMulti(pairs) {
  const out = pairs.map(() => null)
  const measurable = []
  for (let i = 0; i < pairs.length; i++) {
    const [aPath, bPath] = pairs[i]
    try {
      if (!existsSync(aPath) || !existsSync(bPath)) continue
      const da = pngDims(readFileSync(aPath)), db = pngDims(readFileSync(bPath))
      if (!da || !db) continue
      if (da.w !== db.w || da.h !== db.h) { out[i] = 100; continue }
      measurable.push(i)
    } catch { /* unmeasurable */ }
  }
  if (!measurable.length) return out
  let browser
  try {
    browser = await launchChrome({ channel: 'chrome', quiet: true })
    const page = await browser.newPage()
    const res = await page.evaluate(async ([items, tol]) => {
      const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `data:image/png;base64,${s}` })
      const cv = document.createElement('canvas')
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      const draw = (img) => { cv.width = img.width; cv.height = img.height; ctx.drawImage(img, 0, 0); return ctx.getImageData(0, 0, cv.width, cv.height).data }
      const per = []
      for (const [a64, b64] of items) {
        const [ia, ib] = await Promise.all([load(a64), load(b64)])
        const da = draw(ia), db = draw(ib)
        let diff = 0
        for (let i = 0; i < da.length; i += 4) {
          if (Math.abs(da[i] - db[i]) > tol || Math.abs(da[i + 1] - db[i + 1]) > tol || Math.abs(da[i + 2] - db[i + 2]) > tol) diff++
        }
        per.push((diff / (da.length / 4)) * 100)
      }
      return per
    }, [measurable.map((i) => [readFileSync(pairs[i][0]).toString('base64'), readFileSync(pairs[i][1]).toString('base64')]), SHEET_DIFF_TOL])
    measurable.forEach((i, k) => { out[i] = Math.round((res[k] ?? 0) * 100) / 100 })
  } catch {
    /* everything unmeasurable stays null — fail-open */
  } finally {
    if (browser) await browser.close().catch(() => {})
  }
  return out
}

// Single-pair convenience (and the section E entry point): same conventions.
export async function sheetDiffPct(aPath, bPath) {
  return (await sheetDiffPctMulti([[aPath, bPath]]))[0]
}

// #9707: the ledger's materiality pairs — the FULL evidence a REJECT rode on:
// for every camera the blocked qualities use, the BEFORE and the AFTER sheet
// (the abs sheet when both fires carry it, else the first worded sheet
// present on both sides). The ledger's first shape measured the after side
// only: a fire whose BEFORE side moved while its after side did not would
// trip stuck on a pair that actually changed — the evidence is the pair, so
// the measurement is the pair. sheetDiffPctMulti owns the conventions
// downstream: an unmeasurable pair stays null and stuckAssess never trips on
// null (fail-open — a stuck finding needs proof, never a guess).
export function ledgerSheetPairs(sheetDir, priorDir, blockingKeys) {
  const cams = [...new Set((blockingKeys || []).map((k) => QUALITIES.find((q) => q.key === k)?.camera).filter(Boolean))]
  const pairs = []
  for (const cam of cams) {
    for (const side of ['before', 'after']) {
      for (const f of [`${cam}-${side}-abs.png`, `${cam}-${side}-NORTH.png`, `${cam}-${side}-SOUTH.png`]) {
        const cur = join(sheetDir, f), prev = join(priorDir, f)
        if (existsSync(cur) && existsSync(prev)) { pairs.push([cur, prev]); break }
      }
    }
  }
  return pairs
}

// #8853: is this REJECT stuck on its evidence? Pure logic — criticcheck runs
// it on fixture records, no endpoint and no Chrome.
//   history:        readPrVerdictHistory output (oldest first), EXCLUDING the
//                   fire being assessed.
//   currentBlocking: this fire's blockingSet.
//   sheetIdentical: the materiality measurement against the prior REJECT
//                   fire's stored sheets for the cameras the blocked
//                   qualities ride on. true = the evidence is substantially
//                   identical; false = it changed materially (ledger
//                   resets); null = unmeasured (never trip).
export function stuckAssess({ history, currentBlocking, sheetIdentical }) {
  if (!currentBlocking || !currentBlocking.length) return { state: 'pass-or-cant' }
  const prior = (history || []).filter((h) => h.verdict === 'REJECT' && h.blocking && h.blocking.length)
  if (!prior.length) return { state: 'fresh', note: 'first REJECT on this PR in the store — judged on its own' }
  const last = prior[prior.length - 1]
  if (sheetIdentical !== true) {
    return {
      state: 'fresh',
      note: sheetIdentical === false
        ? 'evidence materially changed since the last reject — fresh judgment, ledger reset'
        : 'sheet materiality unmeasured — no trip (fail-open; the gate keeps its conservative read)',
    }
  }
  const repeat = currentBlocking.filter((q) => last.blocking.includes(q))
  const rotated = currentBlocking.filter((q) => !last.blocking.includes(q))
  return {
    state: 'stuck', trip: true, repeat, rotated,
    priorStamp: last.stamp, priorHead: last.head, priorBlocking: last.blocking,
    note: `two rejects on substantially identical evidence — ${repeat.length ? `repeat: [${repeat.join(', ')}]` : ''}${repeat.length && rotated.length ? '; ' : ''}${rotated.length ? `rotated: [${rotated.join(', ')}]` : ''} — the gauge is stuck on this evidence`,
  }
}

// ---------------------------------------------------------------- endpoint

export async function resolveEndpoint(provider = 'omlx') {
  const cfgPath = join(process.env.HOME || '', '.config', 'opencode', 'opencode.json')
  let opts = null
  if (existsSync(cfgPath)) {
    const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'))
    opts = cfg.provider?.[provider]?.options || null
  }
  const base = (process.env.CRITIC_URL || opts?.baseURL || '').replace(/\/+$/, '')
  const key = process.env.CRITIC_KEY || opts?.apiKey || ''
  if (!base || !key) throw new Error(`critic: no endpoint for provider "${provider}" (set CRITIC_URL/CRITIC_KEY or configure provider.${provider} in opencode.json)`)
  let model = process.env.CRITIC_MODEL || ''
  if (!model) {
    // #8347: fetch, not curl — the key rides a request header, never argv,
    // so a failed call cannot leak it through an exec error message.
    const res = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30_000) })
    if (!res.ok) throw new Error(`critic: ${base}/models answered HTTP ${res.status}`)
    const models = (await res.json()).data.map((m) => m.id)
    // Jon's #7836 answer (2026-12-15): the 8-bit build IS the judge —
    // 9/12 vs 5/12 on the pinned-frames replay, and a critic does not need
    // to be fast. Served from mac-studio's oMLX (Jon's serving constraint).
    // Dflash2 on the same server has failed to load (#7781's first replay
    // died on it in 0.3 s), so the preference list is explicit and the
    // fuzzy fallback skips it.
    const prefer = ['Qwen4-35B-A3B-oQ8e-mtp', 'Qwen4-35B-A3B-oQ4e-mtp']
    model = prefer.find((p) => models.includes(p))
      || models.find((id) => id.includes('Qwen4-35B-A3B') && !/Dflash/i.test(id))
      || models[0]
    if (!model) throw new Error('critic: endpoint serves no model')
  }
  return { base, key, model, machine: hostname(), provider }
}

// One fresh stateless call, no tools by construction. Returns the text plus
// the timing and usage the verdict must report (#7781 "Done when").
// #8347: fetch, not curl — the key rides a request header, never argv, so a
// failed call cannot leak it through the exec error's command line.
export async function judgeCall({ ep, parts, maxTokens = 400, temperature = 0, timeoutS = 600 }) {
  const body = JSON.stringify({
    model: ep.model,
    messages: [{ role: 'user', content: parts }],
    max_tokens: maxTokens,
    temperature,
    chat_template_kwargs: { enable_thinking: false },
  })
  const t0 = Date.now()
  try {
    const res = await fetch(`${ep.base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ep.key}` },
      body,
      signal: AbortSignal.timeout(timeoutS * 1000),
    })
    if (!res.ok) throw new Error(`endpoint answered HTTP ${res.status}`)
    const r = await res.json()
    if (r.error) throw new Error(r.error.message || 'endpoint error')
    const u = r.usage || {}
    return {
      text: (r.choices?.[0]?.message?.content || '').trim(),
      secs: +((Date.now() - t0) / 1000).toFixed(1),
      promptTokens: u.prompt_tokens ?? null,
      completionTokens: u.completion_tokens ?? null,
    }
  } catch (e) {
    // Short reason only — never a command line, and scrubbed on top of that
    // so a future transport change cannot carry a key into the verdict.
    return { text: '', secs: +((Date.now() - t0) / 1000).toFixed(1), promptTokens: null, completionTokens: null, error: scrub(String(e.message).slice(0, 200)) }
  }
}

// ------------------------------------------------------------------ sheets

// The clip time m:ss.cc from a sim tick (60 fps), exactly as #7554's capture
// burned it: cs = tick/60*100, then m:ss.cc.
export const fmtTick = (tick) => {
  const cs = Math.round((tick / 60) * 100)
  const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100), cc = cs % 100
  return `${m}:${String(s).padStart(2, '0')}.${String(cc).padStart(2, '0')}`
}

// Compose ONE contact sheet on #7554's tile geometry, exactly (its capture's
// SHEET): tileW 480, gap 4, a 26 px label strip under each tile burning the
// frame's m:ss.cc, background #0b0e14, labels #9aa4b2 600 16px monospace —
// plus the word band the critic recipe requires: the sheet names itself by
// the word printed on it (#7554: never by position). A sheet without labels
// (the recorder #7780 burns time into the frames themselves) drops the strip.
//
// #11925: the return carries `htmlSha` — the sha256 of the composed page's
// bytes, the renderer's INPUT. The screenshot PNG is the renderer's OUTPUT and
// Chrome's rasterization is not a stable function across fires (~0.4% of tile
// pixels wander between fires hours apart on byte-identical HTML — measured on
// the 3c32a3a pair), so the judge cache keys on the HTML pre-image, which IS a
// pure function of (frames, word, geometry): same recording -> same HTML ->
// same key -> the cached answer replays whatever the renderer made of it.
export async function buildSheet({ frames, word, out, labels = null, tileW = 480, cols = 4, bandH = 52, channel = 'chrome' }) {
  if (!frames?.length) throw new Error(`buildSheet: no frames for ${word}`)
  mkdirSync(dirname(resolve(out)), { recursive: true })
  const imgH = await probeAspect(frames[0])
  const tileH = Math.round(tileW * imgH)
  const labelH = labels?.length ? 26 : 0
  const gap = 4
  const rows = Math.ceil(frames.length / cols)
  const sheetW = cols * (tileW + gap) + gap
  const sheetH = bandH + rows * (tileH + labelH + gap) + gap
  const parts = [`<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#0b0e14;font-family:ui-monospace,Menlo,monospace}
    .band{height:${bandH}px;display:flex;align-items:center;justify-content:center;
      color:#fff;font-size:34px;font-weight:700;letter-spacing:14px;background:#000}
    .grid{display:grid;grid-template-columns:repeat(${cols},${tileW}px);gap:${gap}px;padding:${gap}px}
    figure{margin:0}
    img{display:block;width:${tileW}px;height:${tileH}px}
    figcaption{height:${labelH || 0}px;line-height:${labelH || 0}px;color:#9aa4b2;
      font:600 16px monospace;padding-left:4px;overflow:hidden}
  </style>`]
  if (word) parts.push(`<div class="band">${word}</div>`)
  parts.push('<div class="grid">')
  frames.forEach((f, i) => {
    parts.push(`<figure><img src="data:image/png;base64,${readFileSync(f).toString('base64')}" alt=""><figcaption>${labels?.[i] ?? ''}</figcaption></figure>`)
  })
  parts.push('</div>')
  const htmlFile = join(dirname(resolve(out)), `sheet-${word || 'abs'}-${Date.now()}.html`)
  const htmlBytes = Buffer.from(parts.join('\n'), 'utf8')
  writeFileSync(htmlFile, htmlBytes)
  const htmlSha = createHash('sha256').update(htmlBytes).digest('hex')
  const browser = await launchChrome({ channel })
  const page = await browser.newPage({ viewport: { width: sheetW, height: sheetH }, deviceScaleFactor: 1 })
  await page.goto(`file://${htmlFile}`, { waitUntil: 'load' })
  await page.waitForTimeout(300)
  await page.screenshot({ path: out, fullPage: true })
  await browser.close()
  return { path: out, w: sheetW, h: sheetH, htmlSha }
}

async function probeAspect(file) {
  // PNG IHDR: width/height at bytes 16..24, big-endian. No image library needed.
  const buf = readFileSync(file)
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20)
  return w && h ? h / w : 9 / 16
}

// #10515: the head a recording was made at — the evidence's OWN head. The
// recorder (grindbaseline) stamps baseline.json {sha, ...} into the
// recording dir; hand-made dirs follow the seat's `.../head/<sha>` path
// shape, or name the dir the full sha. The judge stamps THIS head on its
// verdict — never the live headRefOid read at fire time: recording at H1,
// pushing H2, then firing over the H1 evidence and stamping H2 mislabels the
// judgment (a stale PASS would merge H2's code on H1's judgment). Empty
// string = the recording carries no provable head; a --pr fire stands down.
const REC_SHA_RE = /^[0-9a-f]{7,40}$/i
export function recordedHeadFor(dir) {
  try {
    const b = JSON.parse(readFileSync(join(dir, 'baseline.json'), 'utf8'))
    const s = String(b.sha || '').trim().toLowerCase()
    if (REC_SHA_RE.test(s)) return s
  } catch { /* no baseline.json — fall to the path shape */ }
  const base = basename(dir).toLowerCase()
  const parent = basename(dirname(dir)).toLowerCase()
  if (REC_SHA_RE.test(base) && (parent === 'head' || base.length === 40)) return base
  return ''
}

// Frames of one recording side: <dir>/frames (judging camera) and, when the
// recorder (#7780) provides it, <dir>/frames-game. A flat dir of PNGs is
// also accepted (single-camera recording — every quality judges from it, and
// the verdict says the camera was not split). #7941: the recorder's NATIVE
// layout is accepted too — grindbaseline writes <outdir>/<sha>/run-<id>-judge
// and run-<id>-game per run, so the seat hands `judge` the recorder's own
// dir and the sheet stage composes from the run dirs' frames (sorted by run
// id, then frame index). Without this bridge the #7780 recorder and the
// #7781 judge never met on disk.
//
// #7995 item 1: `runId` narrows the frames to ONE run's dirs (run-<id>-judge
// / run-<id>-game) — the slice names the run that shows its change, and the
// critic judges on that run. An empty runId keeps the all-run behaviour.
export function recordingFrames(dir, camera = 'judging', runId = '') {
  const sub = camera === 'judging' ? 'frames' : 'frames-game'
  const subDir = join(dir, sub)
  const list = (d) => readdirSync(d).filter((f) => ['.png', '.jpg', '.jpeg'].includes(extname(f).toLowerCase())).sort().map((f) => join(d, f))
  const suff = camera === 'judging' ? '-judge' : '-game'
  if (runId) {
    // the named run only; absent here means the caller already downgraded
    // (the CLI checks both sides before filtering — see recordingRuns)
    const one = join(dir, `run-${runId}${suff}`)
    return existsSync(one) ? list(one) : []
  }
  if (existsSync(subDir)) return list(subDir)
  if (existsSync(dir)) {
    let runDirs = []
    try {
      runDirs = readdirSync(dir).filter((f) => {
        if (!f.startsWith('run-') || !f.endsWith(suff)) return false
        try { return statSync(join(dir, f)).isDirectory() } catch { return false }
      }).sort()
    } catch { /* unreadable: fall through */ }
    if (runDirs.length) return runDirs.flatMap((rd) => list(join(dir, rd)))
  }
  if (camera === 'judging' && existsSync(join(dir, 'frames-game'))) {
    // judging missing but game present: only the game qualities can be judged
    return list(join(dir, 'frames-game'))
  }
  if (existsSync(join(dir, 'frames'))) return list(join(dir, 'frames'))
  return list(dir).filter((f) => !/sheet|\.html$/i.test(f))
}

// #7995: the run ids a recording carries (the recorder's native layout's
// run-<id>-judge / run-<id>-game dirs). Empty for the old flat layouts.
export function recordingRuns(dir) {
  const ids = new Set()
  try {
    for (const f of readdirSync(dir)) {
      const m = /^run-(.+)-(judge|game)$/.exec(f)
      if (!m) continue
      try { if (statSync(join(dir, f)).isDirectory()) ids.add(m[1]) } catch { /* not a dir */ }
    }
  } catch { /* unreadable: no runs */ }
  return [...ids].sort()
}

// #7995 item 2: did the recorder SPLIT the cameras? The native layout's
// run-*-game dirs count as much as a frames-game subdir — the CLI's old
// existsSync(dir/'frames-game') test read a native recording as single-
// camera, skipped the game camera, and then crashed composing sheets for the
// game-camera qualities (camera, park, momentum, look) that referenced
// sheets that were never built.
export function recordingCamSplit(dir) {
  if (existsSync(join(dir, 'frames-game'))) return true
  try {
    return readdirSync(dir).some((f) => /^run-.+-game$/.test(f) && statSync(join(dir, f)).isDirectory())
  } catch { return false }
}

// #8828: are the SIMULATIONS of the two recordings byte-identical? The sim
// trace (trace.json per run-*-cam dir: seed, tick hashes, sim trace, seen
// counters) is a pure function of (commit sim, seed, pads) — frames can still
// differ (presentation-only slice), but for the sim-bound qualities an
// identical trace means an identical result. Compares every (run, camera)
// pair present on BOTH sides; zero comparable pairs means "cannot tell"
// (identical: false, compared: 0) — the caller must skip the override
// honestly, never assume identity.
export function simTracesIdentical(beforeDir, afterDir, filterRun = '') {
  const runIds = (dir) => {
    const ids = new Set()
    try {
      for (const f of readdirSync(dir)) {
        const m = /^run-(.+)-(judge|game)$/.exec(f)
        if (m) try { if (statSync(join(dir, f)).isDirectory()) ids.add(m[1]) } catch { /* not a dir */ }
      }
    } catch { /* unreadable: no runs */ }
    return ids
  }
  const before = runIds(beforeDir), after = runIds(afterDir)
  const common = [...before].filter((id) => after.has(id) && (!filterRun || id === filterRun))
  if (!common.length) return { identical: false, compared: 0 }
  let compared = 0
  for (const id of common) {
    for (const cam of ['judge', 'game']) {
      const a = join(beforeDir, `run-${id}-${cam}`, 'trace.json')
      const b = join(afterDir, `run-${id}-${cam}`, 'trace.json')
      if (!existsSync(a) || !existsSync(b)) continue
      if (!readFileSync(a).equals(readFileSync(b))) return { identical: false, compared: compared + 1 }
      compared++
    }
  }
  return { identical: compared > 0, compared }
}

// #7995 item 3: the reference folder's frozen sheets — the top-level PNGs.
// The frozen set is clip + sheet (studio-infra, 2026-12-15): one 4x3 contact
// sheet per frozen clip, sitting beside the clip it was tiled from, so the
// gap step reads the sheets and the .mp4s stay on disk for Jon. The finder
// is exported so the check can prove it on a fixture (and live on the real
// folder) without a judge call.
export function referenceSheets(refDir) {
  try {
    return readdirSync(refDir).filter((f) => /\.png$/i.test(f)).sort().map((f) => join(refDir, f))
  } catch { return [] }
}

// ------------------------------------------------------------ verdict text

const fmtScores = (scores) => QUALITIES.map((q) => `${q.key} ${scores?.[q.key] ?? '-'}`).join(', ')

// #7995 item 6: the 1–5 absolute scores have never been tested for stability
// (#7511's open leg). They are SHOWN here and labelled unverified; the pair
// leg (applyPassRule — which never reads absScores) is what decides. The one
// exception is a route-changed pair, where the absolute leg is the only
// mechanism (#7554's recipe) — the verdict says so on its face.
export function formatVerdict({ verdict, pairVerdicts, absScores, target, strictness, routeChanged, gaps, meta, targetCant, lowWhy = '', run = '', barNote = '', reasons = [], exhibit = null }) {
  const lines = []
  lines.push(`VERDICT: ${verdict}`)
  // #8294: every verdict states the named quality and its word — the ten
  // verdicts after the law can be counted against the bar. #8522 keeps the
  // word; the bar it states is now "only a WORSE quality blocks".
  const qName = QUALITIES.find((q) => q.name === target || q.key === target)?.name || target
  const word = namedVerdictWord({ pairVerdicts, absScores, target, routeChanged })
  lines.push(`NAMED: ${qName} — ${word}${run ? ` on run "${run}"` : ''} — the bar is: only a quality that went WORSE blocks; better, same and can't-tell pass with this note (#8522).`)
  if (verdict === 'PASS' && (word === 'SAME' || word === "CAN'T TELL")) {
    lines.push(`NOTE: the named quality reads ${word} — it passes with this note attached (#8522: the critic advises, does not block; Jon reads what it thought here).`)
  }
  if (barNote) lines.push(`note: ${barNote} (#8522 — a note, not a wall; the slice is judged on the standard recorded runs).`)
  if (lowWhy) lines.push(`judged at LOW: ${lowWhy} — the bar is "nothing got worse" (#7995, #8522).`)
  if (run) lines.push(`judged on run "${run}" — the run the slice names as showing its change (#7995).`)
  // #13356: the routing is shown on the face of the verdict — what was judged,
  // what was never asked, and why. A PER-QUALITY line reading "-" for an
  // unexhibited quality is absence, not a can't-tell; this line says so.
  if (exhibit) {
    const skipped = QUALITIES.filter((q) => !exhibit.includes(q.key))
    lines.push(`SQUAD EXHIBIT SET (#13356): judged ${exhibit.join(', ')} — never asked: ${skipped.map((q) => `${q.key} (${q.name})`).join(', ')}. The squad config names the qualities this game can exhibit; a category the recording cannot show reads as noise, and #8522 blocks only on a quality that really went WORSE.`)
    const exhibitTargetKey = QUALITIES.find((q) => q.name === target || q.key === target)?.key || target
    if (!exhibit.includes(exhibitTargetKey)) {
      lines.push(`NOTE: the named quality "${qName}" is outside the squad's exhibit set — it was never judged, so it reads CAN'T TELL and passes with this note (#8522, #13356).`)
    }
  }
  lines.push(`SCORES after:  ${fmtScores(absScores?.after)}`)
  lines.push(`SCORES before: ${fmtScores(absScores?.before)}`)
  lines.push(routeChanged
    ? 'SCORES: the absolute leg (route-changed) — UNVERIFIED numbers (#7511\'s open leg: never tested for stability); this verdict rests on them and says so.'
    : 'SCORES: unverified 1–5 numbers (#7511\'s open leg) — shown, never part of the decision; the pair leg decides.')
  lines.push('GAPS:')
  if (gaps?.length) gaps.forEach((g, i) => lines.push(`${i + 1}. ${g}`))
  else lines.push('1. no reference on file — gaps not judged (the critic lane pulls the reference per the squad config)')
  // #8294: a REJECT says WHY — the pass rule's reasons, on the face of the
  // verdict, so the squad reads the bar it missed without digging the record.
  // (#8522: the only reason left is a quality that went WORSE.)
  if (verdict !== 'PASS' && reasons.length) {
    lines.push('REASONS:')
    reasons.forEach((r, i) => lines.push(`${i + 1}. ${r}`))
  }
  lines.push('')
  lines.push(`— ${verdict === 'PASS' ? 'pass' : 'reject'} under ${strictness} strictness (#8522: only a quality that went WORSE blocks)${routeChanged ? ', route-changed: absolute judging only (the verdict says so)' : ''}${targetCant ? ', CAN\'T TELL on the target — it passes with this note (#8522)' : ''}`)
  const detail = QUALITIES.map((q) => {
    const v = pairVerdicts?.[q.key]
    const s = absScores ? `${absScores.before?.[q.key] ?? '-'}->${absScores.after?.[q.key] ?? '-'}` : ''
    const side = v ? { before: 'BEFORE better', after: 'AFTER better', same: 'same', cant: "can't tell" }[v.side] : '-'
    return `${q.key}: ${side}${s ? ` (${s})` : ''}${v?.note ? ` — ${v.note}` : ''}${q.key === (QUALITIES.find((x) => x.name === target || x.key === target)?.key || target) ? ' [target]' : ''}`
  })
  lines.push('PER QUALITY (pair leg, order-swapped agreement):')
  detail.forEach((d) => lines.push(`  ${d}`))
  if (meta) {
    lines.push('')
    lines.push(`judge: ${meta.model} on ${meta.machine} via ${meta.base} — ${meta.calls} calls, ${meta.secs}s total, ${meta.promptTokens} prompt tokens, ${meta.completionTokens} completion tokens`)
  }
  return lines.join('\n')
}

// The marker line the merge gate (scripts/lib/criticgate.mjs) reads, and the
// head it was judged at — a verdict at a stale head never gates a merge.
//
// #7995 item 5: the marker is only as good as the store record behind it.
// When the verdict was filed to the squad store, the marker carries the
// record's store-relative path and the sha256 of its bytes; the gate
// re-reads the file under $FORGE_SQUAD_STORE (default ~/Dev/forge-squads),
// re-hashes it and checks the record's verdict/head/pr against the marker.
// A hand-written "CRITIC: PASS" comment — every lane posts as the same
// account — cannot carry a hash of a file that does not exist, so a comment
// alone never opens a merge again.
export function markerLine(verdict, headSha, storeRel = '', sha256 = '') {
  const lines = [`CRITIC: ${verdict}${headSha ? ` (head ${headSha.slice(0, 7)})` : ''}`, `head: ${headSha || 'unknown'}`]
  if (storeRel) lines.push(`store: ${storeRel}`)
  if (sha256) lines.push(`sha256: ${sha256}`)
  return lines.join('\n')
}

// #8462: the artifact proof (does a store record show a zero-call judge
// fire?) lives in the dependency-free leaf ./zerocall.mjs — it rides into
// the merge sandboxes next to criticgate.mjs without dragging the judge
// engine (and its Chrome ladder) into a plumbing copy.

export function postComment({ pr, body, repo = process.env.REPO || 'jalfern/retrogames' }) {
  execFileSync('gh', ['pr', 'comment', String(pr), '--repo', repo, '--body-file', '-'], { input: body, encoding: 'utf8' })
}

// A tiny promise pool: concurrency-limited async map.
export async function pool(items, n, fn) {
  const out = new Array(items.length)
  let i = 0
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++
      out[k] = await fn(items[k], k)
    }
  })
  await Promise.all(workers)
  return out
}