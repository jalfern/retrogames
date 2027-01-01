// NEVER-BE-DRY — the #1571 rule, pinned: the lanes never run dry.
//
//   npm run neverbudrycheck              # the laws
//   npm run neverbudrycheck -- --mutant # prove every text law can fail
//
// What it pins (all offline — raw text + the pure halves of idle/jonq):
//   1. LANES.md's ladder ends in the NEVER RUN DRY rung, AFTER the #841
//      flagship stage, and the old "may you STOP"-on-flagships sentence is
//      gone; the rung demands a why-weakest line and a player-noticeable
//      gameplay fix (refactor/check-only excluded).
//   2. idle-kick.mjs consults weakestStage only after flagshipStage, and
//      answers the `weak` shape; lib/idle.mjs exports the whole never-dry
//      machinery; warden 4b is the never-dry kick and still never files a
//      question (a dry queue is the warden's normal state, not a crisis).
//   3. jonq refuses dry-queue asks, caps new-title asks at one per lane
//      per week, and sweep flags Default:-without-`question` issues — the
//      flag carries the FORGE prefix so ROBOT_SHAPE keeps it out of
//      answer-detection (a JONQ: prefix false-answered questions, #1403).
//   4. weakestStage behaves: most-unowned-gaps loses (weakest = worst),
//      held titles skipped, QA-owned gaps discounted, ties to the older
//      title, an empty shelf answers null (only then is STOP legal); and
//      frozen (`waiting-jon`) feedback suppresses but never weakens (#3074),
//      and an idle-kick meta-issue is not weakness of the game it cites
//      (#3981), and naming is title-only — a pass body quoting sibling
//      titles scores nobody (#4146), and QA's own work-item records are
//      not builder weakness (#2910 — a complaint wearing `QA —` still is).
//   5. the registry really enumerates (the pick must come from the shelf
//      as it is, not from memory), and the alias + CORE entry exist so CI
//      actually runs this file.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseGaps, parseRegistry, weakestStage, flagshipStage, qaIdleStage, heldDirs, heldGames, ownsGap, stripGapWrapping } from './lib/idle.mjs'
import { validateAsk, titleAskBlocked, unlabeledQuestions, UNLABELED_FLAG } from './lib/jonq.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(root, p), 'utf8')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

// ---------------------------------------------------------------- texts ----
const forgeMd = read('scripts/LANES.md')
const warden = read('scripts/warden.sh')
const kick = read('scripts/idle-kick.mjs')
const idleLib = read('scripts/lib/idle.mjs')
const jonqLib = read('scripts/lib/jonq.mjs')
const jonqCli = read('scripts/jonq.mjs')
const pkg = read('package.json')
const checksTable = read('scripts/checks.mjs')
const registry = read('src/config/games.js')

// ------------------------------------------------------------- the laws ----
const rungPresent = (t) => /NEVER RUN DRY\s*\(###?1571\)/i.test(t)
    || (/NEVER RUN DRY/i.test(t) && /#1571/.test(t))
const rungAfterFlagship = (t) => {
    const dry = t.search(/NEVER RUN DRY/i)
    const flagship = t.search(/Never idle the builder \(#841\)/)
    return dry > -1 && flagship > -1 && dry > flagship
}
const stopOnFlagshipsGone = (t) => !/flagship.s every gap is owned may you STOP/.test(t)
const rungDemands = (t) => /why-weakest/i.test(t) && /check-only change does not count/i.test(t)
const kickWired = (t) => /flagshipStage\(/.test(t) && /\|\|\s*weakestStage\(/.test(t)
    && t.search(/flagshipStage\(/) < t.search(/\|\|\s*weakestStage\(/)
    && /stage\.weak/.test(t)
const idleExports = (t) => /export function weakestStage/.test(t) && /export function parseRegistry/.test(t)
    && /export function heldDirs/.test(t)
const idleDeclinesFrozen = (t) => /includes\('waiting-jon'\)/.test(t)
// #3981: the phantom's reporter must not weaken the game it cites — the
// weakestStage named-count must carry the meta-issue decline.
const idleDeclinesPhantom = (t) => /idle-kick\/i\.test\(q\.title/.test(t) && /\\bKICK\\s\+\[A-Z0-9\]\/\.test\(q\.title/.test(t)
// #2910: the named count must decline QA's own work-item records — the
// `QA —` convention prefix AND the work-item shape must BOTH be present,
// so a complaint wearing the prefix keeps its full power (#3981 boundary).
const idleDeclinesQaPass = (t) => /QA\\s\*\[—–-\]/.test(t)
    && /polish pass\(es\)\?\|polish round\|polish carry\|fidelity pass\|first-time player pass\|art gaps\? \\d\|from the #\\d\+ pass/.test(t)
// #3479: the import regex must carry the default-alias branch — a shelf that
// silently drops `import XGame from '../games/X'` mis-scores never-dry.
const idleParsesDefaults = (t) => /\(\?:\\\{\[\^\}\]\*\\\}\|\\w\+\)\\s\+from/.test(t)
// #11856: a disproof is a WHOLE-BULLET law — the filter chain must carry the
// `disproven` and `do not re-file/claim/chase` clauses. The CometDriftHD phone-legs
// bullet carried its do-not-claim record at char 2890 of a 4042-char bullet,
// past every 400-char head window, and the picker fired `KICK COMET DRIFT HD 1`
// on a doubly-owned gap. #11963: the measured verb extends to `chase` (both
// CometDriftHD disproof records say "Do not re-chase the slab"), plus the
// head-declaration law — a bullet LEADING with `CHASED AND RULED OUT` is a
// disproof record, not a gap (same species as **BLOCKED**/**DISCLAIMER**).
const idleDeclinesDisproof = (t) => t.includes('\\bdisproven\\b/i.test(g)')
    && t.includes('\\bdo not re-(?:file|claim|chase)\\b/i.test(g)')
    && t.includes('^\\*{0,2}CHASED AND RULED OUT\\b/i.test(g.trim())')
// #11963: the scout-round CLOSURE record — `(#N, scout round N) — **CLOSED by
// the scout's build**` is shipped history, not a gap. PickRush's gap 0 carried
// this exact shape (#11943 CLOSED, `shipped` label) and the picker fired
// `KICK PICK RUSH 0 weak` on it once the disproof records declined. The law is
// the measured idiom: a scout-round parenthetical anchor followed by a BOLD
// closure word; `**OPEN** (scout round N, #N)` records still score.
const idleDeclinesScoutClosure = (t) => t.includes('\\(\\s*#\\d+[^)]*\\bscout round \\d+[^)]*\\)\\s*[—–-]\\s*\\*\\*(?:CLOSED|FIXED|SHIPPED)\\b/i.test(g)')
// #11856: the stages take a jonIssues owners channel and merge it into owners —
// a `waiting-jon` issue owns the gap its words name until Jon answers (the
// safe direction of #3074: ownership may only grow).
const idleTakesJonOwners = (t) => t.includes('jonIssues = []')
    && t.includes('qaIssues.concat(jonIssues)')
    && t.includes('ownsGap(owners')
const wardenNeverAsks = (t) => !/jonq\.mjs"? ask/.test(t)
const wardenNeverDryRung = (t) => /NEVER-DRY KICK/.test(t) && /#1571/.test(t)
const jonqRefusesDry = (t) => /DRY_QUEUE_SHAPE\.test\(/.test(t)
const jonqCapsTitle = (t) => /TITLE_ASK_DAYS\s*=\s*7/.test(t) && /titleAskBlocked\(/.test(t)
const cliChecksCap = (t) => /titleAskBlocked\(recent/.test(t)
const sweepFlagsUnlabeled = (t) => /unlabeledQuestions\(/.test(t) && /UNLABELED_FLAG/.test(t)
const flagIsRobotShaped = (t) => /FORGE: unlabeled question/.test(t) // JONQ: would read as Jon's answer (#1403)
const aliasWired = (p, table) => /"neverbudrycheck"\s*:/.test(p) && /'neverbudrycheck'/.test(table)

// --------------------------------------------------------------- laws ----
ok(rungPresent(forgeMd), 'LANES.md is missing the NEVER RUN DRY rung (#1571) — the picking order ends dry')
ok(rungAfterFlagship(forgeMd), 'the never-dry rung must sit AFTER the #841 flagship stage (flagship order is Jon\'s)')
ok(stopOnFlagshipsGone(forgeMd), 'LANES.md still promises STOP once flagships are spent — that is the dry rule #1571 replaced')
ok(rungDemands(forgeMd), 'the rung must demand a why-weakest line and exclude refactor/check-only changes')
ok(kickWired(kick), 'idle-kick.mjs must answer KICK ... weak via weakestStage after flagshipStage')
ok(idleExports(idleLib), 'lib/idle.mjs must export weakestStage + parseRegistry + heldDirs')
ok(idleDeclinesFrozen(idleLib), "weakestStage's named count must decline `waiting-jon` feedback (#3074 — an unactionable item is not weakness)")
ok(idleDeclinesPhantom(idleLib), "weakestStage's named count must decline idle-kick meta-issues (#3981 — a report about the kick naming its own game is not weakness)")
ok(idleDeclinesQaPass(idleLib), "weakestStage's named count must decline QA work-item records (#2910 — QA's own `QA —` passes stay with QA, #6178; the decline is the work-item shape, so a complaint wearing the prefix still counts)")
ok(idleDeclinesDisproof(idleLib), 'parseGaps must decline whole-bullet disproof / do-not-re-claim records (#11856 — the record sat 2890 chars deep in a 4042-char bullet, past every head window)')
ok(idleTakesJonOwners(idleLib), 'the stages must take the jonIssues owners channel and merge it into owners (#11856 — a waiting-jon issue owns the gap its words name until Jon answers)')
ok(wardenNeverAsks(warden), 'warden.sh files a question — the warden never asks; only sessions ask, via jonq')
ok(wardenNeverDryRung(warden), 'warden 4b must name the never-dry kick (#1571)')
ok(jonqRefusesDry(jonqLib), 'validateAsk must refuse dry-queue asks (DRY_QUEUE_SHAPE)')
ok(jonqCapsTitle(jonqLib), 'the new-title ask needs the 7-day per-lane cap (TITLE_ASK_DAYS + titleAskBlocked)')
ok(cliChecksCap(jonqCli), 'jonq ask must actually consult titleAskBlocked before filing')
ok(sweepFlagsUnlabeled(jonqCli), 'sweep must flag Default:-without-question issues (unlabeledQuestions + flag constant)')
ok(flagIsRobotShaped(jonqLib), 'the flag comment must be FORGE-prefixed — a non-robot prefix would false-answer the issue (#1403)')
ok(aliasWired(pkg, checksTable), 'neverbudrycheck must exist in package.json AND CORE.checks, or CI never runs it')

// ------------------------------------------------- weakestStage fixtures ----
const GS = [
    { dir: 'Pong', label: 'PONG', gaps: ['a', 'b'] },
    { dir: 'Adventure', label: 'ADVENTURE', gaps: ['x', 'y', 'z'] },
    { dir: 'Held', label: 'HELD GAME', gaps: ['p', 'q', 'r', 's'] },
]
const qa = [{ title: 'QA — HELD GAME: polish pass', body: 'juice it' }]
ok(JSON.stringify(weakestStage({ games: GS, qaIssues: qa, heldDirs: ['Held'] }))
    === JSON.stringify({ game: 'ADVENTURE', dir: 'Adventure', gap: 'x', index: 0, score: 3, weak: true }),
'weakestStage must name the unheld title with the most unowned gaps, oldest gap first')
ok(weakestStage({ games: GS, qaIssues: [], heldDirs: [] }).dir === 'Held',
'the weakest is the WORST: most open work wins')
ok(weakestStage({ games: [GS[0], { ...GS[1], gaps: ['z', 'y', 'x'] }], qaIssues: [], heldDirs: [] }).gap === 'z',
'ties break toward... the first-listed gap stays oldest (README order)')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: [] },
    { dir: 'Other', label: 'OTHER', gaps: [] },
], qaIssues: [{ title: 'QA — OTHER: something', body: 'polish' }], heldDirs: [] }).dir === 'Other',
'open feedback naming a game makes it weak even with an empty gap list (score from feedback)')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: [] },
    { dir: 'Other', label: 'OTHER', gaps: [] },
], qaIssues: [{ title: 'QA — OTHER: something', body: 'polish', labels: ['feedback', 'waiting-jon'] }], heldDirs: [] }) === null,
'#3074: waiting-jon feedback names weakness no lane may act on — naming must not weaken it; an otherwise-dry shelf stays STOP-legal')
ok(weakestStage({ games: [
    { dir: 'Other', label: 'OTHER', gaps: ['alpha gap'], },
], qaIssues: [{ title: 'QA — OTHER: polish pass', body: 'alpha gap remains open', labels: ['feedback', 'waiting-jon'] }], heldDirs: [] }) === null,
'#3074: ownership stays label-blind — a waiting-jon issue still SUPPRESSES the gaps it owns (the fix must never rekind a suppressed gap into a kick)')
ok(weakestStage({ games: [
    { dir: 'Other', label: 'OTHER', gaps: [] },
], qaIssues: [{ title: 'QA — OTHER: something', body: 'polish', labels: ['feedback'] }], heldDirs: [] }).dir === 'Other',
'#3074 boundary: actionable feedback (no waiting-jon) still weakens — the filter must not blind the ladder')
ok(weakestStage({ games: [
    { dir: 'Contra', label: 'CONTRA', gaps: [] },
], qaIssues: [{ title: 'QA — PINBALL: residue', body: 'parity-pinned art-kit contract (#3259)', labels: ['feedback'] }], heldDirs: [] }) === null,
'#3788: embedded substrings must not name a game — "contract" is not CONTRA (phantom KICK CONTRA -1, 2026-11-27)')
ok(weakestStage({ games: [
    { dir: 'Contra', label: 'CONTRA', gaps: [] },
], qaIssues: [{ title: 'qa(contra): trainable-adapter polish pass', body: 'REC-chip verify', labels: ['feedback'] }], heldDirs: [] }).dir === 'Contra',
'#3788 boundary: punctuation-adjoined names still count — `qa(contra):` names CONTRA')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: [] },
], qaIssues: [{ title: 'idle-kick: phantom KICK PONG -1 weak from a self-naming title (#1571 third shape)', body: 'the kick aimed at PONG but no gap and no real feedback name it', labels: ['feedback', 'lane:games'] }], heldDirs: [] }) === null,
'#3981: an idle-kick meta-issue is not weakness of the game it cites — the verdict quote `KICK <GAME>` is self-naming; an otherwise-dry shelf stays STOP-legal (the shape that kept KICK BRITANNIA -1 weak alive after its cause was gone)')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: [] },
], qaIssues: [{ title: 'QA — PONG: kickback feel is dead', body: 'KICK off the wall feels mushy', labels: ['feedback'] }], heldDirs: [] }).dir === 'Pong',
'#3981 boundary: real feedback about kicking still weakens — the decline is title-shaped (an `idle-kick:` reporter or an uppercase verdict quote); a `QA — <GAME>:` finding survives whatever its body says')
ok(weakestStage({ games: [], qaIssues: [], heldDirs: [] }) === null,
'an empty shelf answers null — ONLY then is STOP legal')
ok(heldDirs(GS, [{ labels: ['building'], title: 'POLISH — HELD GAME: q', body: '' }]).join() === 'Held',
'heldDirs skips titles a building/building-qa issue is inside')

// ---- punctuation twins must not break a hold or ownership (#4120) ----
// 2026-11-29 22:10–22:29Z: #4117 titled `QA — Q-BERT: art & fidelity pass`
// (feedback + building-qa) while the registry label is `Q*BERT`; norm()
// preserved the punctuation difference, heldDirs missed the hold, and
// idle-kick answered `KICK Q*BERT -1 weak` — aiming builder slot b at the
// exact game the QA mini merged its art pass on minutes later (#4118).
// fold() — #3788's law for the named count — must apply to holds and
// game-name ownership too. Direction: folding is monotone widening; it can
// only ADD holds and ADD ownership, never rekindle a suppressed gap.
ok(heldDirs([{ dir: 'QBert', label: 'Q*BERT', gaps: [] }], [{ labels: ['building-qa'], title: 'QA — Q-BERT: art & fidelity pass', body: '' }]).join() === 'QBert',
'#4120: a punctuation-twin title holds the game — `Q-BERT` titles hold `Q*BERT` labels')
ok(weakestStage({ games: [{ dir: 'QBert', label: 'Q*BERT', gaps: [] }],
    qaIssues: [{ title: 'QA — Q-BERT: art & fidelity pass', body: 'fix reads src/games/QBert/index.jsx — the center HUD pair', labels: ['feedback', 'building-qa'] }],
    heldDirs: heldDirs([{ dir: 'QBert', label: 'Q*BERT', gaps: [] }], [{ labels: ['feedback', 'building-qa'], title: 'QA — Q-BERT: art & fidelity pass', body: 'fix reads src/games/QBert/index.jsx — the center HUD pair' }]),
}) === null,
'#4120 warden replay: the #4117 shelf answers null — the named count fires through the body dir-mention (qbert) while the title twin hides the hold; only the fold catches it. Never `KICK Q*BERT -1 weak` while a building-qa issue holds the game')
ok(heldGames([{ title: 'POLISH — double·dragon: fist feel' }]).includes('DOUBLE DRAGON'),
'#4120: heldGames folds twin punctuation too — a flagged flagship title keeps its hold')
ok(ownsGap([{ title: 'QA — Q-BERT: polish', body: 'the flip colors stutter' }], 'Q*BERT', 'the flip colors stutter') === true,
'#4120: ownsGap matches the game name across punctuation twins — a twin-titled issue can own its gaps')
ok(ownsGap([{ title: 'QA — PONG: polish', body: 'the flip colors stutter' }], 'Q*BERT', 'the flip colors stutter') === false,
'#4120 boundary: folding names, not guesses — an issue about another game owns nothing here')
ok(heldDirs([{ dir: 'Pong', label: 'PONG', gaps: [] }], [{ labels: ['building'], title: 'POLISH — HELD GAME: q', body: '' }]).join() === '',
'#4120 boundary: folding must not phantom-hold — a title holding HELD GAME does not hold PONG')

// ---- volatile wrapping must not break ownership (#11306) ------------------
// 2026-12-26: #11296 (QA — PAPERS, PLEASE-MIN: polish pass) quotes the
// README's three `**SCOUT ROUND 1 — …**` bullets verbatim MINUS the round
// label. ownsGap's 40-char folded handle was `scout round 1 no interrogation
// the origi` — absent from #11296 — so all three gaps read unowned and
// idle-kick answered `KICK PAPERS, PLEASE-MIN 0 weak` every tick, breaking
// #3074's asymmetry (the declined work item must suppress the gaps it names).
// The fix: ownsGap also tests the substance handle — the bullet folded with
// its volatile wrapping (fences, `SCOUT ROUND N —`) stripped. Monotone: the
// verbatim handle still tests; ownership may only grow, never rekindle.
const PPM_GAP0 = '**SCOUT ROUND 1 — no interrogation:** the original lets you question a head about a discrepancy and watch the answer'
ok(ownsGap([{ title: 'QA — PAPERS, PLEASE-MIN: polish pass', body: '- **No interrogation:** the original lets you question a head about a discrepancy and watch the answer' }],
    'Papers, Please-Min', PPM_GAP0) === true,
'#11306: a quoting issue that drops the round label owns the gap — the handle starts at the bullet\'s substance')
ok(ownsGap([{ title: 'QA — PAPERS, PLEASE-MIN: polish pass', body: PPM_GAP0 }],
    'Papers, Please-Min', PPM_GAP0) === true,
'#11306 boundary: the verbatim handle still tests — quoting the full bullet owns it as before')
ok(ownsGap([{ title: 'QA — PAPER CUT: polish', body: 'the original lets you question a head about a discrepancy' }],
    'Papers, Please-Min', PPM_GAP0) === false,
'#11306 boundary: folding names, not guesses — another game\'s issue repeating the substance words owns nothing here')
ok(ownsGap([{ title: 'QA — XY: polish', body: 'xy ab' }], 'XY', '**SCOUT ROUND 1 — ab**') === false,
'#11306 floor: a substance under 12 folded chars is a label ghost, not repetition — the degenerate bullet falls back to the verbatim handle\'s terms')
ok(stripGapWrapping('**SCOUT ROUND 2 — the thing:** prose') === 'the thing:** prose'
    && stripGapWrapping('**No magic.** The original\'s spell layer is absent.') === 'No magic.** The original\'s spell layer is absent.'
    && stripGapWrapping('plain bullet, no wrap') === 'plain bullet, no wrap',
'#11306: stripGapWrapping takes the fences and the round label only — bold-label and plain bullets keep their full head')
ok(ownsGap([{ title: 'POLISH — EXCITEBIKE: the phone ride is untaught', body: 'the rendered phone pad needs a tutorial' }],
    'Excitebike',
    '**SCOUT ROUND 1 — the phone ride is untaught.** The rendered phone pad needs a tutorial') === true,
'#11306 on the second measured board: Excitebike\'s scout bullet, quoted without its round label, owns the gap')

// ---- the short-quote shape (#13054) ----------------------------------------
// 2027-01-01: #13027 (the Arena Archery roster question, AWAITING) quotes the
// README's gap title verbatim — 'One duel shape against the depth bar', 36
// folded chars — and stops. Both 40-char handles overshoot the quote into the
// bullet's volatile wrapping (`** (scout round 2, #12982):`), so the parked
// question was invisible to ownsGap and idle-kick answered `KICK ARENA ARCHERY
// 0 weak` on work Jon parked. The third handle is the gap's folded leading
// bold title, under the same substance floor and the window cap. Monotone:
// ownership may only grow (#3074).
const AA_GAP0 = '**One duel shape against the depth bar** (scout round 2, #12982): TowerFall — the declared feel bar — is built on a roster of movement-distinct archers and modes beyond the versus duel'
ok(ownsGap([{ title: 'Arena Archery: grow the duel roster, or keep the single shape?',
    body: "Gap 3 of #13015 (scout round 2, #12982): 'One duel shape against the depth bar'. Gaps 1-2 shipped in PR #13024." }],
    'Arena Archery', AA_GAP0) === true,
'#13054: a short-title quote owns the gap — the folded bold-title handle catches what both 40-char windows overshoot')
ok(ownsGap([{ title: 'QA — Arena Archery: polish pass', body: 'general notes about the duel shape and its grounds rotation' }],
    'Arena Archery', AA_GAP0) === false,
'#13054 boundary: a same-game issue that does not quote the title stays unowned — the handle is the title, not the game name')
ok(ownsGap([{ title: 'QA — XY: polish', body: 'xy ab' }], 'XY', '**ab** the rest of the bullet carries real weight here') === false,
'#13054 floor: a bold title under 12 folded chars is a label ghost like any other substance — it proves no repetition')

// ---- suffix-variant holds (#7289) -----------------------------------------
// 2026-12-14: #7243's title names `PRINCE OF PERSIA`; the registry also
// carries `PRINCE OF PERSIA EX` (dir PrinceOfPersiaEx — the #7243 fork).
// heldDirs matched title-contains-full-form only, so the EX dir escaped the
// hold and the never-dry kick answered `KICK PRINCE OF PERSIA EX 0 weak` —
// naming the game lane d was inside (one-lane-per-game law, AGENTS.md).
// A title naming a game now holds every registry entry whose name form
// EXTENDS that name by suffix words (`… EX`, `… HD`, `… II`); holds may
// only grow (#3074), title-only (#2571), folded (#4120) — unchanged laws.
ok(heldDirs([
    { dir: 'PrinceOfPersia', label: 'PRINCE OF PERSIA', gaps: [] },
    { dir: 'PrinceOfPersiaEx', label: 'PRINCE OF PERSIA EX', gaps: [] },
], [{ labels: ['building'], title: 'GAME — PRINCE OF PERSIA: the massive upgrade — way up on graphics, animation, worlds', body: '' }]).join() === 'PrinceOfPersia,PrinceOfPersiaEx',
'#7289: a title naming the base game holds the EX-suffixed variant — `PRINCE OF PERSIA` in a title holds `PRINCE OF PERSIA EX`')
ok(heldDirs([
    { dir: 'PrinceOfPersia', label: 'PRINCE OF PERSIA', gaps: [] },
    { dir: 'PrinceOfPersiaEx', label: null, gaps: [] },
], [{ labels: ['building'], title: 'GAME — PRINCE OF PERSIA: the massive upgrade', body: '' }]).join() === 'PrinceOfPersia,PrinceOfPersiaEx',
'#7289: the suffix hold reads every name form — a label-less EX entry is held through its camel-split dir words')
ok(weakestStage({ games: [
    { dir: 'PrinceOfPersia', label: 'PRINCE OF PERSIA', gaps: ['a gap'] },
    { dir: 'PrinceOfPersiaEx', label: 'PRINCE OF PERSIA EX', gaps: ['stage 2'] },
], qaIssues: [], heldDirs: heldDirs([
    { dir: 'PrinceOfPersia', label: 'PRINCE OF PERSIA', gaps: ['a gap'] },
    { dir: 'PrinceOfPersiaEx', label: 'PRINCE OF PERSIA EX', gaps: ['stage 2'] },
], [{ labels: ['building'], title: 'GAME — PRINCE OF PERSIA: the massive upgrade', body: '' }]), settled: [] }) === null,
'#7289 warden replay: the #7243 shelf answers null — never `KICK PRINCE OF PERSIA EX 0 weak` while a building issue is inside the game')
ok(heldDirs([
    { dir: 'PrinceOfPersia', label: 'PRINCE OF PERSIA', gaps: [] },
    { dir: 'PrinceOfPersiaEx', label: 'PRINCE OF PERSIA EX', gaps: [] },
], [{ labels: ['building'], title: 'QA — MOMENTUM RUNNER: art & fidelity pass', body: '' }]).join() === '',
'#7289 boundary: the suffix hold fires only off a NAMED registry form — an unrelated title phantom-holds neither')
ok(heldDirs([
    { dir: 'SuperMario', label: 'SUPER MARIO BROS', gaps: [] },
    { dir: 'MarioKart', label: 'SUPER MARIO KART', gaps: [] },
    { dir: 'SuperMarioClassic', label: 'SUPER MARIO BROS (ORIGINAL)', gaps: [] },
], [{ labels: ['building-qa'], title: 'QA — SUPER MARIO BROS: polish pass', body: '' }]).join() === 'SuperMario,SuperMarioClassic',
'#7289 boundary: the suffix hold extends from the LONGEST contained form only — a `SUPER MARIO BROS` title holds the (ORIGINAL) variant but not SUPER MARIO KART, a different game the shorter dir form `super mario` would have false-held (#3074)')

// ---- code spellings must not break the shelf (#4142) ----------------------
// 2026-11-30 ~01:00Z: the warden launched slot b with `ultima1 -1 weak`
// while the ONLY evidence on the shelf was #4140 (`QA — ULTIMA II: art &
// fidelity pass`, building-qa). Three compounding misses: the js-dos block
// registers `label: "ULTIMA I"` with DOUBLE quotes — parseRegistry's
// single-quote-only regex silently dropped 8/93 labels; an unsplit dir like
// `Ultima1` has no camelCase boundary, so #3788's named-count matched the
// RAW identifier against folded title+body, and #4140's commit-scope quotes
// ("no `art(ultima2)` commit exists", "(#4130, `art(ultima1)`)") "named"
// ULTIMA I; and with the label null the Roman-numeral title could hold
// nothing. Direction (#3074): fixes may only remove false weakness and grow
// holds/ownership — never rekindle a suppressed gap, never release a hold.
ok(parseRegistry(`import Ultima1Game from '../games/Ultima1'
const routes = [
    {
        path: "/ultima1",
        component: Ultima1Game,
        label: "ULTIMA I",
    },
]`).some((g) => g.dir === 'Ultima1' && g.label === 'ULTIMA I'),
'#4142: parseRegistry accepts double-quoted labels — the js-dos block (8/93 entries) must not shelf naked')
ok(parseRegistry(`import { ZorkI, ZorkII } from '../games/Zork'
const routes = [
    { component: ZorkI, label: "ZORK I", },
    { component: ZorkII, label: "ZORK II", },
]`).some((g) => g.dir === 'Zork' && g.label === 'ZORK I'),
'#4142: every binding of a multi-name import maps to the shared dir — routes pair (first label sticks, one shelf entry per dir)')
const u4140 = { title: 'QA — ULTIMA II: art & fidelity pass',
    body: 'Never-passed title picked by the FORGE-QA e″ rotation (studio, 2026-11-30): no `art(ultima2)` commit exists; game-code dirs clean for >3 days. The shared DosShell boot-card/bezel pass (#4130, `art(ultima1)`) covers all five shells structurally, so this pass targets the per-title gaps of ULTIMA II (1982, RETRO bar).',
    labels: ['feedback', 'building-qa', 'lane:qa'] }
const ultimaShelf = [{ dir: 'Ultima1', label: 'ULTIMA I', gaps: [] }, { dir: 'Ultima2', label: 'ULTIMA II', gaps: [] }]
ok(heldDirs(ultimaShelf, [u4140]).includes('Ultima2'),
'#4142: a Roman-numeral title holds through the double-quoted label — QA IS inside Ultima II')
ok(weakestStage({ games: ultimaShelf, qaIssues: [u4140], heldDirs: heldDirs(ultimaShelf, [u4140]) }) === null,
'#4142 warden replay: the #4140 shelf answers null — a commit-scope quote in another issue body is not a game mention; never `KICK ULTIMA I -1 weak` again')
ok(weakestStage({ games: [{ dir: 'Ultima1', label: 'ULTIMA I', gaps: [] }],
    qaIssues: [{ title: 'qa(ultima1): the overworld tiles look flat', body: 'tile variety, see src/games/Ultima1', labels: ['feedback'] }],
    heldDirs: [] }).dir === 'Ultima1',
'#4142 boundary: an identifier in a TITLE still names the game — the decline is body-quotes only, titles keep their word (#2571)')
ok(weakestStage({ games: [{ dir: 'Ultima1', label: 'ULTIMA I', gaps: ['the combat HUD is bare'] }],
    qaIssues: [{ title: 'QA — SPACE INVADERS: residue', body: 'ultima1: the combat HUD is bare too', labels: ['feedback'] }],
    heldDirs: [] }) === null,
'#4142: ownership ORs the dir spelling — an issue referencing `ultima1` keeps owning the gap now the label parses (ownership may only grow, #3074)')

// ---- sibling references in pass bodies are not weakness (#4146) -----------
// 2026-11-30 ~01:40Z, minutes after #4144: `KICK ULTIMA IV -1 weak` again.
// ULTIMA IV had zero gaps and NO issue titling it — #4145 `QA — ULTIMA III`
// (the QA e″ rotation) wrote "oldest cohort on the shelf alongside Ultima
// IV/V" and the body channel scored every quoted sibling. On series shelves
// (ULTIMA I–V, ZORK I–III) every pass would phantom-kick its siblings
// forever. Fix: named-count title-only — #2571's own law, extended to the
// last body channel. Direction: removes false weakness only; ownership and
// holds keep title+body substring matching (#3074).
ok(weakestStage({ games: [{ dir: 'Ultima4', label: 'ULTIMA IV', gaps: [] }, { dir: 'Ultima5', label: 'ULTIMA V', gaps: [] }],
    qaIssues: [{ title: 'QA — ULTIMA III: art & fidelity pass',
        body: 'Never-passed title picked by the FORGE-QA e″ rotation: no `art(ultima3)` commit exists — oldest cohort on the shelf alongside Ultima IV/V).',
        labels: ['feedback', 'building-qa', 'lane:qa'] }],
    heldDirs: [] }) === null,
'#4146 warden replay: a ULTIMA III pass body quoting Ultima IV/V names neither — never `KICK ULTIMA IV -1 weak` from a sibling reference')
ok(weakestStage({ games: [{ dir: 'Ultima4', label: 'ULTIMA IV', gaps: [] }],
    qaIssues: [{ title: 'QA — ULTIMA IV: the battle screen is plain', body: 'sprites and palette, see src/games/Ultima4', labels: ['feedback'] }],
    heldDirs: [] }).dir === 'Ultima4',
'#4146 boundary: a real complaint still weakens — title-named feedback keeps its full power whatever the body channel lost')

// ---- QA's own work items are not builder weakness (#2910) ----------------
// 2026-12-13 ~15:19Z: `KICK TIDAL RUSH -1 weak` on a gap-free shelf — the
// score's only source was #6513 (`QA — TIDAL RUSH: polish pass (rung 14 —
// the gate approach)`, `feedback`), a QA work item FORGE-QA files and claims
// itself (#6178: the builder rung claims player bug reports; QA's `QA —`
// passes stay with QA). When QA claimed the item the same shelf answered
// NONE (building-qa hold) — the kick alternated with the lane that filed
// it. The decline is the work-item SHAPE (convention prefix + work word),
// so both #3074 boundaries hold: a complaint wearing `QA —` still scores,
// and player-style feedback (no prefix) still scores.
{
    const workItems2910 = [
        'QA — TIDAL RUSH: polish pass (rung 14 — the gate approach)',
        'QA — DEFENDER: polish pass (post #7002 — the meteor kill is heard now)',
        'QA — ULTIMA II: art & fidelity pass',
        'QA — SUPER MARIO KART: polish round 3 (rocket-start juice, item fanfare, finish sting)',
        'QA — ZELDA: first-time player pass (spawn under octorok fire, empty sword cave, jargon HUD)',
        'QA — GRIND CITY: polish carry (post #6688 — the ULP band ships)',
    ]
    const shelf2910 = [
        { dir: 'TidalRush', label: 'TIDAL RUSH', gaps: [] },
        { dir: 'Defender', label: 'DEFENDER', gaps: [] },
        { dir: 'Ultima2', label: 'ULTIMA II', gaps: [] },
        { dir: 'SuperMarioKart', label: 'SUPER MARIO KART', gaps: [] },
        { dir: 'Zelda', label: 'ZELDA', gaps: [] },
        { dir: 'GrindCity', label: 'GRIND CITY', gaps: [] },
    ]
    ok(weakestStage({ games: shelf2910,
        qaIssues: workItems2910.map((t) => ({ title: t, body: 'juice it', labels: ['feedback'] })),
        heldDirs: [] }) === null,
        '#2910: a gap-free game named only by QA work-item records scores 0 for the builder rung — never `KICK TIDAL RUSH -1 weak` from #6513\'s own shape (the #6513/#7035/#7054/#7046 family)')
    ok(weakestStage({ games: [
        { dir: 'Pong', label: 'PONG', gaps: [] },
        { dir: 'Other', label: 'OTHER', gaps: [] },
    ], qaIssues: [{ title: 'OTHER: the gate approach eats every speedrun', body: 'no QA record on the shelf names it', labels: ['feedback'] }], heldDirs: [] }).dir === 'Other',
        '#2910 boundary: player-style feedback (no `QA —` prefix) naming a gap-free game still weakens — the decline is QA-record-shaped, not feedback-shaped')
    ok(weakestStage({ games: [
        { dir: 'Pong', label: 'PONG', gaps: [] },
        { dir: 'Raccoon', label: 'RACCOON HEIST', gaps: [] },
    ], qaIssues: [{ title: 'QA — RACCOON HEIST: the shell footer paints over the playfield bottom band', body: 'seen at 1x on desktop', labels: ['feedback'] }], heldDirs: [] }).dir === 'Raccoon',
        '#2910 boundary: a complaint wearing the `QA —` prefix still weakens — the decline needs the work-item shape too (the RACCOON HEIST art-defect family)')
}

// ---- QA's ranked art-gap lists are work items too (#9063/#9075, 2026-12-19) --
// Same leak one shape wider: `KICK Q*BERT -1 weak` on a gap-free README whose
// only named source was #9063/#9075 (`QA — QBERT: art gaps 2-5 from the
// #9058 pass`, `feedback` + `lane:qa`) — QA's ranked gap lists pulled from an
// internal art pass, the same work-item family as #6513's polish pass. Worse
// than the #2910 original: the phantom KICK means weakestStage never misses,
// so the SCOUT rung (#7294) sat shut behind false weakness. The decline is
// the ranked-list shape (numbered gaps, or a citation of a forge pass); a
// real art complaint wearing `QA —` keeps its full power.
{
    ok(weakestStage({ games: [
        { dir: 'QBert', label: 'Q*BERT', gaps: [] },
        { dir: 'Pong', label: 'PONG', gaps: [] },
    ], qaIssues: [
        { title: 'QA — QBERT: art gaps 2-5 from the #9058 pass', body: 'ranked critique, bar: RETRO', labels: ['feedback'] },
        { title: 'QA — QBERT: art gaps 3-5 from the #9058 pass', body: 'ranked critique, bar: RETRO', labels: ['feedback'] },
    ], heldDirs: [] }) === null,
        '#9063: a gap-free game named only by ranked art-gap work items scores 0 for the builder rung — never `KICK Q*BERT -1 weak` from QA\'s own pass list (the SCOUT rung stays reachable)')
    ok(weakestStage({ games: [
        { dir: 'QBert', label: 'Q*BERT', gaps: [] },
        { dir: 'Pong', label: 'PONG', gaps: [] },
    ], qaIssues: [
        { title: 'QA — QBERT: the flying disc collapses to a narrow bar mid-spin', body: 'seen in play on desktop', labels: ['feedback'] },
    ], heldDirs: [] }).dir === 'QBert',
        '#9063 boundary: a real art complaint wearing the `QA —` prefix still weakens — the decline is the ranked-list shape, not the word "art" (#3981 law holds)')
}

// ---- Restored subsections do not score (#3553 follow-up, 2026-11-26) ----
// `### Restored in …` subsections inside Honest gaps are shipped history. The
// old parser stopped only at h2 and counted nine restored Adventure bullets as
// open gaps — ADVENTURE scored 13 on never-dry where the honest count was 1,
// and idle-kick aimed slot b at a phantom. #8546 narrowed the h3 stop to the
// Restored CLASS: scout-round h3s stay inside the section, Restored still ends.
ok(parseGaps('## Honest gaps\n- Real open A.\n- Real open B.\n\n### Restored in the #1545 polish pass\n- the magnet attracts items now\n\n## Other section\n- outside the list\n').join('|')
    === 'Real open A.|Real open B.',
'the Restored-h3 class ends the Honest gaps list — Restored bullets do not score (#3553, narrowed by #8546)')
ok(parseGaps('- No guidance surface — restored in the #1572 feel pass item 2 (see below).').length === 0,
'"Restored in the #N pass" bullets are CLOSED-class history, not gaps')
{
    // #8546: a non-Restored h3 (a scout round) no longer ends the section —
    // its bullets score, and a later `### Restored …` still stops the count.
    ok(parseGaps('## Honest gaps\n\n### Scout #1 round 2\n\n- Open scout bullet.\n\n### Restored in the #9 pass\n- shipped bullet\n').join('|')
        === 'Open scout bullet.',
    '#8546: scout-round h3 bullets score; the Restored-h3 class still ends the list')
}
{
    // #8546 acceptance on the real README: the scout-round subsections are
    // visible, every shipped bullet declines (CLOSED by #N / DISCLAIMER), and
    // the open bullets are the ONLY gaps the picker sees for SSX. #8543
    // shipped (PR #8585): its instructor-card bullet closes and declines.
    // #8544 shipped (PR #8597): the snowflake-multiplier bullet closes and
    // declines. #7294 scout round 3 (slot a, 2026-12-18) left two closures
    // (freeride sheet time + memory, the attract-reset throw) and one open
    // bullet (kicker lips at chase distance); #8815 shipped (forge slot a,
    // 2026-12-18): the lip tell closes that last bullet, so the shelf's SSX
    // gap list is EMPTY — every round-3 bullet has shipped and declines, and
    // the picker no longer kicks a free lane at SSX for phantom work.
    // #7294 scout round 4 (slot d, 2026-12-19, #9002) then played the cabinet
    // and left THREE open bullets; all three were filed the same session as
    // owned queue work (#9022 = SSX#0 local two-player, #9023 = SSX#1 secret
    // venues, #9024 = SSX#2 the roster's last two riders, each carrying its
    // `gap:` id), and the round's top bullet (the career reward loop) closed
    // as CLOSED (#9002). #9024 shipped (forge slot e, 2026-12-19): the
    // roster's last two seats ride as the house's medal tiers — NOVA on the
    // silver house, VEX on the gold — so the SSX#2 bullet closes and
    // declines; TWO OPEN filed bullets remain. #9022 shipped (forge slot a,
    // 2026-12-19): the couch 2P seat rides split-screen on one keyboard, so
    // the SSX#0 bullet closes and declines; ONE OPEN filed bullet remains.
    // #9023 shipped (forge slot a, 2026-12-19): the secret venues ride —
    // PIPE DREAM (a showoff win opens it) and UNTRACKED (a finished freeride
    // opens it) sit on earned spines past the rotation, so the SSX#1 bullet
    // closes and declines and the SSX gap list is EMPTY — every filed bullet
    // has shipped and declines, and no picker kicks a free lane at SSX for
    // phantom work. The pin moves with the state exactly as #8815, #9024 and
    // #9022 moved it: nothing phantom, nothing unowned.
    // #9156 (forge slot a scout round, 2026-12-19): the round played SSX as a
    // player and filed two bullets — the top one (the trick-name pop painting
    // through the instructor card) CLOSED same session as CLOSED (#9156); the
    // second (the watch-exit gate mismatch) filed as POLISH #9170 and rode as
    // the one OPEN bullet. The pin moved 0 -> 1 the same way #9024, #9022 and
    // #9023 moved it: nothing phantom (the closed bullet declines), nothing
    // unowned (the open bullet names its issue).
    // #9170 (forge slot a, 2026-12-19): CLOSED same issue — the owner named
    // (React `screen` owns both gates; over -> attract is held 900 ms on both
    // paths, so the crossfade can never meet the chips), the shot-verified
    // frame re-read as the card's designed aPop echo, and the real defect on
    // the path fixed (the labeled WATCH tap now seats the prover on the
    // multi-screen boot; the warmup -> race chain keeps him seated). The pin
    // moves 1 -> 0 and the SSX gap list is EMPTY again — every filed bullet
    // has shipped and declines; nothing phantom, nothing unowned.
    // #9260 (forge slot a scout round 4, 2026-12-19): played SSX as a player
    // and filed two bullets — the top one (Showoff clearable with zero input:
    // 18,626 pts measured against the 8,000 house) CLOSED same session as
    // CLOSED (#9260); the second (the gun drop-in: 1-in-3 zero-input BAIL at
    // the gun + a left-wall pin, probed twice per rule 8, mechanism
    // unresolved) rides as the one OPEN bullet. The pin moves 0 -> 1 the same
    // way #9156 moved it: nothing phantom (the closed bullet declines), and
    // the open bullet is the picker's fuel — measured evidence plus probe
    // guidance for the lane it gets kicked to.
    // #9288 (forge slot a, 2026-12-20): the gun drop-in bullet CLOSED as a
    // named-unit closure same session it was fixed — instrumented the window
    // (the warmup BAIL! was a frame-counted callout leak across the
    // warmup→race hand-off; the "wall pin" was zero-steer drift on curve≈0
    // segments, walls being crash valves), fixed both in index.jsx, pinned
    // by ssxcheck ×5 proven red. The pin moves 1 -> 0 the same way #9260
    // moved it: nothing phantom (the closed bullet declines), and a clean
    // gaps list stops the picker kicking resolved evidence.
    const gaps = parseGaps(read('src/games/SSX/README.md'))
    ok(gaps.length === 0,
        '#8546/#8815/#9002/#9024/#9022/#9023/#9156/#9170/#9260/#9288: parseGaps(SSX) === 0 — every bullet shipped as a named-unit closure; nothing phantom, nothing stale, nothing left to kick')
}
{
    const md = read('src/games/Adventure/README.md')
    const gaps = parseGaps(md)
    ok(!gaps.some((g) => /variant selector/i.test(g)),
        'ADVENTURE: the variant-selector line is marked CLOSED by #1572 (VARIANTS + SELECT GAME ship today)')
    ok(!gaps.some((g) => /pen-shaped dragon sounds/.test(g)),
        'ADVENTURE: the silent-cart adjudication carries **DISCLAIMER** and is not scored weakness')
    ok(!gaps.some((g) => /magnet \*\*attracts|dragon \*\*respawns|guidance tab|chew|sparkle|rooms cut/i.test(g)),
        'ADVENTURE: no Restored-subsection bullet counts against the title anymore')
}
{
    // #6989: the phantom that kicked the never-dry stage twice on 2026-12-13
    // (`KICK TIDAL RUSH 0 weak` at 13:12Z and 14:38Z). The BAY SERIES bullet
    // is 100% shipped work — every clause struck or `CLOSED by slice/rung N`
    // — and the hash-demanding decline let it phantom-kick a free lane onto
    // completed work. The named-unit closure declines it; this pin holds.
    // AMENDED 2026-12-31 (slot d, #12858): scout round 34 played the title
    // as a player (desktop + phone legs, zero pageerrors) and filed two
    // genuinely open bullets into this section — spray reading as confetti
    // at phone scale, and the couch split reading one sea as two liquids —
    // both played and photographed, neither shipped. The `=== 0` snapshot is
    // stale; same amendment idiom as the #9705 pin below. The pin keeps its
    // original law — every shipped bullet in the section is still declined
    // by the named-unit closures (the BAY SERIES bullet, round 33's
    // landscape seat) — and pins the new honest state: exactly those two
    // open bullets remain, and no shipped unit is among them.
    // AMENDED 2026-12-31 (slot a, #12891): the spray/confetti bullet shipped
    // as a named-unit closure in this very PR — the roost curtain throws one
    // sheet at chase distance (`CLOSED by #12891` in the README, the decline
    // law doing its job) — so the `=== 2` snapshot is stale. Same idiom again:
    // the pin keeps its original law (a shipped bullet never phantom-kicks;
    // the named-unit closures decline it) and pins the new honest state:
    // exactly ONE open bullet remains (the couch split), the closed spray
    // bullet is declined, and no shipped unit is among the open ones.
    // AMENDED 2026-12-31 (#12921): the couch-split bullet shipped as a
    // named-unit closure in this very PR — the sea fragment's three per-eye
    // tone levers step back toward the shared jewel base under uCouch
    // (`CLOSED by #12921` in the README, the decline law doing its job) — so
    // the `=== 1` snapshot is stale. Same idiom again: the pin keeps its
    // original law (a shipped bullet never phantom-kicks; the named-unit
    // closures decline it) and pins the new honest state: ZERO open bullets
    // remain in the section, and every shipped unit (BAY SERIES, the
    // landscape seat, spray/confetti, the couch split) is declined.
    const gaps = parseGaps(read('src/games/TidalRush/README.md'))
    ok(gaps.length === 0
        && !gaps.some((g) => /spray reads as confetti|two different liquids|BAY SERIES|sprint meter rides/i.test(g)),
        '#6989: parseGaps(TidalRush README) === 0 — the couch-split closure declines; named-unit closures never phantom-kick the never-dry stage')
}
{
    // #9705: the phantom that re-kicked MARBLE MADNESS gap 0 every tick. The
    // scout-round bullet for the GOAL COMPASS (#9437, shipped — goalCompass()
    // in camera.js, wired in index.jsx) read "Closed by the goal compass
    // (#9437)": words sit between "by" and the hash, so no CLOSED-by law
    // (/CLOSED by #\d+/, /CLOSED \(#\d+/, named units) matches and the
    // shipped bullet survived parseGaps as open gap 0 — the documented
    // #3813/#4025/#6989/#9658 failure mode, where a lane following the kick
    // files POLISH against completed work. The fix re-marks the notation
    // ("Closed by #9437 (the goal compass)") — one phrase, the prose stays
    // (#3672 law) — and this pin holds the declined state: every scout-round
    // bullet has shipped (#9437 compass + the six #9520 closures), so the
    // list is EMPTY and nothing phantom remains to kick.
    // AMENDED 2026-12-29 (slot a, #12384): scout round #2 re-opened the
    // section with two genuinely open bullets (the landscape header overlap
    // and the GOAL-label clip) — the `=== 0` invariant is stale. The pin
    // keeps its original law (a shipped bullet never phantom-kicks: the
    // round-2 score-arc bullet, `Closed by #12384`, is declined) and pins
    // the new honest state: exactly the two open bullets remain, and none
    // of them is the shipped score arc.
    // AMENDED 2026-12-29 (slot b, #12405): both round-2 bullets shipped and
    // were closed by the book in the same PR — the landscape chrome by
    // #12402 (PR #12403, `08d2432`, closed late: the bullet sat unclosed and
    // phantom-kicked MarbleMadness#0 for a cycle) and the GOAL-label clip by
    // #12405 (the glyph margin law). The `=== 2` state is gone; the honest
    // state is EMPTY again — every scout-round bullet has shipped and the
    // original law (a shipped bullet never phantom-kicks) is what this pin
    // now holds.
    const gaps = parseGaps(read('src/games/MarbleMadness/README.md'))
    ok(gaps.length === 0
        && !read('src/games/MarbleMadness/README.md').match(/Open —\s*\n?\s*scout round #2\.(?!\s*Closed)/),
        '#9705: parseGaps(MarbleMadness README) — shipped bullets decline (score arc #12384, landscape #12402, goal label #12405) and the list is EMPTY: no phantom gap remains to kick (amended from === 2, #12405)')
}
{
    // #9718: the phantom that re-kicked CENTIPEDE gap 0 every tick. The
    // #9554 polish-pass bullet for the FLEA MOTION (shipped — the vertical
    // drop, the bottom exit and the mushroom trail live in sim.js, pinned by
    // centipedechek §menagerie + centipedadrive's sky-shot summon) read
    // "CLOSED — Flea motion (#9554)": words sit between "CLOSED" and the
    // paren and there is no "by", so no CLOSED-by law (/CLOSED by #\d+/,
    // /CLOSED \(#\d+/, named units) matches and the shipped bullet survived
    // parseGaps as open gap 0 — the documented #3813/#4025/#6989/#9658/#9705
    // failure mode, where a lane following the kick files POLISH against
    // completed work. Flagged latent on #9554 by lane e's 2026-12-21 sweep
    // before the issue closed (17:07:21Z); the picker answered `KICK
    // CENTIPEDE 0 weak` from then on. The fix re-marks the notation
    // ("CLOSED (#9554) — Flea motion") — one phrase, the prose stays (#3672
    // law) — and this pin held the declined state: the flea bullet leaves
    // the open list, and the honest UNVERIFIED shot-cap bullet remained the
    // only gap Centipede still owed (the re-mark removes the phantom and
    // nothing else).
    // #9762: the world moved twice more. #9728 shipped the one-dart gun law
    // (MAX_BULLETS = 1, the Atari 1981 manual, "The Firing Mechanism") but
    // left the shot-cap bullet reading "UNVERIFIED … not changed this
    // session" — stale prose, so the picker kept phantom-kicking CENTIPEDE 0
    // against shipped work (the #3672/#3813/#6989/#9658/#9705 family in its
    // newest shape: a bullet with NO closure marker at all). #9762 closed the
    // bullet per the notation law (leading ~~ + the #9728 evidence, the
    // prose stays as history). This pin holds THAT declined state: the
    // shot-cap bullet leaves the open list and Centipede owes no gap at all —
    // the closure removed the phantom and nothing else.
    const gaps = parseGaps(read('src/games/Centipede/README.md'))
    ok(!gaps.some((g) => /Flea motion/.test(g)),
        '#9718: the shipped flea-motion bullet (#9554) declines — its em-dash re-mark matches the by-less CLOSED law and must not phantom-kick the never-dry stage')
    ok(!gaps.some((g) => /UNVERIFIED — on-screen shot cap/.test(g)),
        '#9762: the shot-cap bullet declines too — #9728 shipped the one-dart law and the bullet is closed per notation law, so it must not phantom-kick the never-dry stage')
    // #12904 (2026-12-31): the world moved again. Scout round 2 played the
    // garden as a player and wrote four honest bullets into the README; the
    // top one (the zapper's death — heard but never seen) is BUILT by the
    // same PR and re-marked `CLOSED (#12904)` per the notation law (#3813's
    // by-less twin — one phrase at the head, the prose stays as history).
    // The emptiness assertion was a calibration of the state at #9762, not a
    // law that Centipede can never owe a gap again: the honest state is now
    // exactly the three remaining scout-r2 bullets (ragged column entry,
    // missing HIGH SCORE, no two-player mode) — open work the picker should
    // see, with both historical phantoms still declined above. Harness-only
    // calibration, no game-behaviour change (AGENTS rule 5a).
    // #12945 (2027-01-01): the world moved twice more — stage 1 (the column
    // seat, `084b3ce`) and stage 2 (the marquee HI column, the same issue's
    // next PR) each closed their own scout-r2 bullet with the notation law
    // (`CLOSED (#12945 …)`, the prose stays as history). The three-bullet
    // assertion above was a calibration of the state at #12904, not a law:
    // the honest state is now exactly the one remaining scout-r2 bullet
    // (two-player) — open work the picker should see, with every closed
    // bullet still declined above. Harness-only calibration, no
    // game-behaviour change (AGENTS rule 5a).
    // #13051 (2027-01-01): the world moved once more. The two-player bullet
    // was a RECEIPT, not open work — #12945's duel shipped (the issue closed
    // 2027-01-01, `matchWinner` live in sim.js) — but the bullet carried no
    // closure marker, so parseGaps read it as open and the picker phantom-
    // kicked `CENTIPEDE 0` against shipped work (the #3672/#3813 family in
    // its newest shape). Scout round 3 (slot c) re-marked it `CLOSED
    // (#12945)` per the notation law and found the one honest remaining
    // divergence — the pinned entry direction — which this same PR builds and
    // closes (`Fixed this session (#13051)`). The one-bullet assertion above
    // was a calibration of the state at #12945, not a law: the honest state
    // is now an empty open list — every scout bullet closed by its own build,
    // every phantom still declined below. Harness-only calibration, no
    // game-behaviour change (AGENTS rule 5a).
    ok(gaps.length === 0 &&
        !gaps.some((g) => /two-player/.test(g)) &&
        !gaps.some((g) => /column enters ragged/.test(g)) &&
        !gaps.some((g) => /HIGH SCORE/.test(g)) &&
        !gaps.some((g) => /zapper's death is heard/.test(g)) &&
        !gaps.some((g) => /entry was pinned/.test(g)),
        '#9762+#12904+#12945+#13051: the phantoms stay declined, the death bullet closed by its own build (#12904), the column/HI bullets by their own stages (#12945), the two-player receipt by its own shipment (#12945) and the entry bullet by its own build (#13051) — the open list is empty, not a phantom, not stale')
}
// ---- #10035: the CLAIM-COLON form and the scout receipt -------------------
// Two phantom sources fired lane c's 2026-12-22 fire at shipped/owned work.
// Hole 1: Emberwood's shipped journey-map bullet records its closure as
// `CLOSED:` — a colon, no adjacent hash — so every hash-demanding law
// (#961/#3813/#7870/#9961/#9966) missed it and idle-kick answered
// `KICK Emberwood 0`, short-circuiting the chain. Hole 2: CometDriftHD's
// round-5 scout RECEIPT ("coverage closed, no new gap") was counted as a
// gap, shifting the real phone-frame bullet from index 0 to 1 and staling
// #8624's `gap: CometDriftHD#0` mechanical id — the id channel read the
// receipt as owned and the real gap (owned by #8624 in prose, waiting-jon)
// as free, firing `KICK COMET DRIFT HD 1`. The filter now declines both
// shapes; the #961 anchor law still guards hole 1 (a bare `CLOSED:` with no
// # anywhere names nothing and stays a gap), and a real open gap survives.
{
    ok(parseGaps('## Honest gaps\n- **(scout 2026-12-22, #9799 round 16) The pause card had no picture of the vale.** Fresh eyes walked the help pages. CLOSED: the pause card now carries a journey map over the SCREENS registry.\n').length === 0,
        '#10035 hole 1: a CLAIM-COLON closure (`CLOSED:` + an issue anchor in the head window) declines — the shipped pause-card bullet must not phantom-kick `KICK Emberwood 0`')
    ok(parseGaps('## Honest gaps\n- CLOSED: the gate is shut — a key is owed somewhere in the vale.\n').length === 1,
        '#10035 hole 1 boundary (#961 law): a bare `CLOSED:` with NO issue anchor names nothing by design — it stays an open gap; the decline must not eat honest work')
    ok(parseGaps('## Honest gaps\n- **Round 5 (scout slot c 2026-12-22, #10009): coverage closed, no new gap — the rest ruled out by play.** ten browser sessions, zero pageerrors.\n').length === 0,
        '#10035 hole 2: a `no new gap` scout receipt declines — it is history, not work, and counting it shifted the real bullet\'s index and staled the mechanical gap id beneath it')
    ok(parseGaps('## Honest gaps\n- **Half-solid platforms are still missing.** the static surface is owed.\n').length === 1,
        '#10035 boundary: a real open gap survives — the two declines remove phantoms and nothing else')
}
{
    // The two phantoms on the real READMEs. The pins assert the phantoms'
    // ABSENCE, not a gap count — the honest list moves as rounds ship, but a
    // declined phantom must never re-enter. These are the regression proof:
    // if either filter law regresses, the receipt/pause-card reappears here.
    ok(!parseGaps(read('src/games/Emberwood/README.md')).some((g) => /pause card had no picture/i.test(g)),
        '#10035: Emberwood\'s shipped pause-card bullet (CLOSED: colon form) declines — no `KICK Emberwood 0`')
    ok(!parseGaps(read('src/games/CometDriftHD/README.md')).some((g) => /no new gap/i.test(g)),
        '#10035: CometDriftHD\'s round-5 scout receipt (no new gap) declines — the phone-frame bullet keeps its index, so #8624\'s `gap: CometDriftHD#0` stays correct')
}
// ---- #10136: the receipt family's ninth shape — "no new delta found" -------
// DoubleDragon's Round 2 verification receipt (QA lane gpu3090, 2026-12-22)
// says "played the issue's five checkpoints, no new delta found" — a natural
// variation of #10035 hole 2's "no new gap" that the `!/no new gap/i` clause
// missed. The receipt parsed as gap 0, idle-kick answered `KICK DOUBLE DRAGON
// 0` against a list the README itself declares "stands fully closed", and the
// warden's tick read the same phantom ("weakest stage it saw: DOUBLE DRAGON
// 0") — the ninth shape of the #3672/#3813/#7870/#9961/#9966/#10035 failure
// mode. The receipt clause now covers the observed family (gap|delta); the
// #961 anchor law is untouched — a claim with no anchor still names nothing.
{
    ok(parseGaps('## Honest gaps\n- **Round 2 (2026-12-22, QA lane gpu3090) — played the issue\'s five checkpoints, no new delta found.** Desktop 1280×720 on real keys: the attract demo ran 9 s clean. The honest-gaps list below stands fully closed.\n').length === 0,
        '#10136: a `no new delta found` verification receipt declines — it is history, not work; counting it phantom-kicked `KICK DOUBLE DRAGON 0` against a fully-closed list')
    ok(parseGaps('## Honest gaps\n- **The rope-phase partner read is still owed.** No verification pass has walked it on real keys.\n').length === 1,
        '#10136 boundary: a real open gap survives — the widened receipt clause removes phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/DoubleDragon/README.md')).some((g) => /no new delta found/i.test(g)),
        '#10136: DoubleDragon\'s Round 2 receipt declines on the real README — the phantom `KICK DOUBLE DRAGON 0` can never re-enter')
}
// ---- #10449: the receipt family's tenth shape — "no new player-visible delta" ---
// DoubleDragon's Round 20 scout receipt (slot c, 2026-12-23, #10434) writes
// "no new player-visible delta. Found: 0." — one hyphenated adjectival
// filler between "new" and the noun, past the `no new (?:gap|delta)`
// adjacency law. The receipt parsed as gap 0, idle-kick answered
// `KICK DOUBLE DRAGON 0` against a list the round itself declares found-0,
// and the warden's tick read the same phantom into every session's prompt —
// the #3672/#3813/#7870/#9961/#9966/#10035/#10136 lineage in its tenth
// shape. The clause's own comment named the prescription: "a tenth shape
// extends the family with its own fixture, never a blanket decline" — the
// filler is now BOUNDED (≤2 adjectival words), and the noun vocabulary
// (gap|delta) plus the substring/whole-bullet laws are untouched.
{
    ok(parseGaps('## Honest gaps\n- **Round 20 (2026-12-23, scout #7294, slot c, played as a player) — every surface a player touches played; no new player-visible delta. Found: 0.** Desktop 1280×720 on real keys: the attract cycle ran clean; zero page errors on six legs.\n').length === 0,
        '#10449: a `no new player-visible delta` scout receipt declines — it is history, not work; counting it phantom-kicked `KICK DOUBLE DRAGON 0` against a found-0 list')
    ok(parseGaps('## Honest gaps\n- **The rope-phase partner read is still owed.** No verification pass has walked it on real keys.\n').length === 1,
        '#10449 boundary: a real open gap survives — the bounded filler removes phantoms and nothing else')
    ok(parseGaps('## Honest gaps\n- **The lift\'s crest scan is still owed — the fix needs no new mechanics, only a better eye.**\n').length === 1,
        '#10449 boundary: the noun vocabulary is untouched — "no new mechanics" is not a receipt, the bullet survives')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/DoubleDragon/README.md')).some((g) => /no new player-visible delta/i.test(g)),
        '#10449: DoubleDragon\'s Round 20 receipt declines on the real README — the phantom `KICK DOUBLE DRAGON 0` can never re-enter')
}
// ---- #10147: the hash-sandwich form — "CLOSED by the #NNNN ship" ----------
// Emberwood's boss-lair bullet (466e575, #10124) records its closure as
// `— **CLOSED by the #10124 ship**:` — claim word, "by", an article, the
// anchor, a ship noun, with the claim word buried at char 586 of the bullet.
// Every hash-demanding law missed it (#9705's class: words between "by" and
// the hash), so the shipped bullet parsed as gap 0 and idle-kick answered
// `KICK Emberwood 0` (observed 2026-12-22T20:44Z) — the #3672/#3813 failure
// mode in a new notation shape. The adjacency law now allows the article
// filler; the #961 anchor law is untouched — a claim with no adjacent hash
// still names nothing.
{
    ok(parseGaps('## Honest gaps\n- **(scout 2026-12-22, #10124 round 18) Two of the four boss lairs taught nothing before the fight.** The Maw carried no bossHint sign, so its armor rule arrived only by watching the thorn cycle. — **CLOSED by the #10124 ship**: bossHint signs at d1-e2 (7,1) and d2-f3 (7,1) in the established idiom.\n').length === 0,
        '#10147: the hash-sandwich closure (`CLOSED by the #NNNN ship` — article between "by" and the anchor) declines — the shipped boss-lair bullet must not phantom-kick `KICK Emberwood 0`')
    ok(parseGaps('## Honest gaps\n- FIXED by the #4242 sweep — the gate now opens on both floors.\n').length === 0,
        '#10147: FIXED joins the claim vocabulary (the #9966 triple) — `FIXED by the #N` declines like CLOSED')
    ok(parseGaps('## Honest gaps\n- CLOSED by the antechamber pass — the lair sign is still owed.\n').length === 1,
        '#10147 boundary (#961 law): `CLOSED by the …` with NO adjacent hash names nothing — it stays an open gap; the widened filler must not eat honest work')
    ok(parseGaps('## Honest gaps\n- The d3 boss lair still teaches nothing before the fight.\n').length === 1,
        '#10147 boundary: a real open gap survives — the new clause removes phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/Emberwood/README.md')).some((g) => /CLOSED by the #10124 ship/i.test(g)),
        '#10147: Emberwood\'s shipped boss-lair bullet (hash-sandwich form) declines on the real README — the phantom `KICK Emberwood 0` can never re-enter')
}
// ---- #10509: the LEAD-DASH form — the dash twin of #10035 hole 1 ------------
// CometDriftHD's camera-occlusion receipt (db948d9, the #10447 ship; scout
// slot a witnesses 2026-12-23, #10431 rotation round 11) records its closure
// as `**SHIPPED — …** (#10447; …)` — the claim word LEADS the bullet, an em
// dash separates, and the anchor paren sits ~150 chars out: past the colon
// law's `:\s` (the bullet's only colons follow "scenery" and "round 11)",
// never the claim word) and past claimsClosure's 60-char bridge, so the
// picker AND the sweep were both silent. The receipt parsed as gap 0 and
// idle-kick answered `KICK COMET DRIFT HD 0` — observed twice within minutes
// of the merge (slot a's derivation, slot b's warden kick) — the
// #3672/#3813/#7870/#9961/#9966/#10035/#10136/#10147/#10449 lineage in its
// eleventh shape. The decline is LEAD-SCOPED on purpose: mid-bullet, a claim
// word followed by a dash is ordinary prose — the measured #9710
// false-positive pair lives in this very README (the OPEN phone-audit
// bullet's "the blind spot is closed —", char ~1120, with #7294 in the
// head), and an anywhere-scoped `\b…\b` dash law would phantom-reject
// exactly that bullet. So only a claim word at the bullet's LEAD (after an
// optional bold marker, dash immediately after the word) declines — and only
// with a `#\d+` in the 400-char head window; the #961 anchor law stands.
{
    ok(parseGaps('## Honest gaps\n- **SHIPPED — the chase camera had no occlusion law for trackside scenery: off-course, props swallowed the eye on all three form factors** (#10447; scout slot a witnesses 2026-12-23, #10431 rotation round 11): the naming pass plus the band-only skirt landed.\n').length === 0,
        '#10509: a LEAD-DASH closure (`**SHIPPED — …** (#NNNN; …)`) declines — the shipped camera receipt must not phantom-kick `KICK COMET DRIFT HD 0`')
    ok(parseGaps('## Honest gaps\n- **OPEN — the phone legs render a broken frame, and the phone audit cannot see it** (scout 2026-12-22, #7294 round 3): the blind spot is closed — no. The audit still cannot see the frame; the gap stands.\n').length === 1,
        '#10509 boundary (#9710 pair): `closed —` MID-PROSE in an OPEN bullet is punctuation, not a claim — lead-scoping keeps the real gap; an anywhere-scoped dash law would phantom-reject exactly this bullet')
    ok(parseGaps('## Honest gaps\n- **SHIPPED — a claim word with no anchor anywhere in the head** names nothing by the anchor law.\n').length === 1,
        '#10509 boundary (#961 law): a bare lead-dash claim with NO `#\\d+` in the head window names nothing by design — it stays an open gap; the decline must not eat honest work')
    ok(parseGaps('## Honest gaps\n- **The crest scan on the plateau lip is still owed.** No pass has walked it on real keys.\n').length === 1,
        '#10509 boundary: a real open gap survives — the new clause removes phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/CometDriftHD/README.md')).some((g) => /chase camera had no occlusion law/i.test(g)),
        '#10509: CometDriftHD\'s shipped camera receipt (lead-dash form) declines on the real README — the phantom `KICK COMET DRIFT HD 0` can never re-enter, and the phone-frame bullet keeps index 0 so #8624\'s `gap: CometDriftHD#0` stays correct')
}

// ---- #10666: the found:0 heading-declaration form — the twelfth shape --------
// DoubleDragon's Round 23 slot-d parallel play (2026-12-24, scout #7294,
// #10630) records its zero-findings receipt as `**… — corroborates found:
// 0.**`: the count TERMINATES the bold heading, and the bullet carries no
// claim word and no `no new <noun>` clause, so every decline above missed
// it and the picker answered `KICK DOUBLE DRAGON 0` against a found-0 list
// (observed 2026-12-23, gpu3090; #3672/#3813/#7870/#9961/#9966/#10035/
// #10136/#10147/#10449/#10509 lineage). The decline is HEADING-TERMINAL on
// purpose: `found: 0` at the bold-close is a receipt; a mid-heading mention
// is prose and survives. Bounded to the literal 0 — a nonzero count is
// never a receipt (#9966 measured law).
{
    ok(parseGaps('## Honest gaps\n- **Round 23, slot d\'s parallel play (2026-12-24, scout #7294, #10630) — corroborates found: 0.** The rotation kicked two lanes three minutes apart and both played. Two independent plays now rule the same list out; the next round scouts with fresh legs, not a re-walk of this one.\n').length === 0,
        '#10666: a heading-terminal `found: 0` declaration declines — the slot-d receipt must not phantom-kick `KICK DOUBLE DRAGON 0`')
    ok(parseGaps('## Honest gaps\n- **The last audit found: 0 of them measured, and the gap stands.** No re-walk has proven otherwise; the list still owes its proof.\n').length === 1,
        '#10666 boundary: `found: 0` MID-heading ("0 of them measured") is not terminal — the bold-close law keeps the real gap; a blanket `found: 0` law would phantom-reject exactly this bullet')
    ok(parseGaps('## Honest gaps\n- **The scout logged found: 3 new deltas on the factory floor.** The list still owes its fix.\n').length === 1,
        '#10666 boundary (#9966 law): a NONZERO count is never a receipt — `found: 3` survives, the clause is bounded to the literal 0')
    ok(parseGaps('## Honest gaps\n- **The crest scan on the plateau lip is still owed.** No pass has walked it on real keys.\n').length === 1,
        '#10666 boundary: a real open gap survives — the new clause removes phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/DoubleDragon/README.md')).some((g) => /slot d's parallel play/i.test(g)),
        '#10666: DoubleDragon\'s slot-d corroborate-receipt (found:0 heading form) declines on the real README — the phantom `KICK DOUBLE DRAGON 0` can never re-enter')
}
// ---- #11252: the build-receipt idiom — the seventeenth shape -----------------
// DoubleDragon's Round 33 build receipt (2026-12-25, QA lane gpu3090, built
// from #11139 item 3) heads its bullet `… Found: 0 (a ladder item, not a
// scout find). Built: 1.**` — the found-0 law (#10666) demands `found: 0` at
// the bold-close and this heading terminates on a build count instead, and the
// BUILT laws (#10767/#10800) demand the `(#\d+` paren the idiom never writes
// ("built from #11139 item 3" names its anchor bare). The shipped receipt
// parsed as gap 0 and idle-kick answered `KICK DOUBLE DRAGON 0` — two lanes
// kicked on it in one tick (2026-12-25 evening; the #961/…/#10876 lineage,
// seventeenth shape). The law is the measured idiom: `built from` + an
// optional article + an ADJACENT `#\d+` in the head window.
{
    ok(parseGaps('## Honest gaps\n- **Round 33 (2026-12-25, QA lane gpu3090, built from #11139 item 3) — Bolo\'s flank walks as an additional wave. Found: 0 (a ladder item, not a scout find). Built: 1.** The arcade\'s Bolo walks in "with his flank of goons"; the port closes solo per #7354\'s settled law.\n').length === 0,
        '#11252: the build-receipt idiom (`built from #N`, no paren) declines — the shipped Round 33 receipt must not phantom-kick `KICK DOUBLE DRAGON 0`')
    ok(parseGaps('## Honest gaps\n- **Round 34 (2026-12-25, slot c) — built from the #11139 queue: the flank wave shipped with the continuation law.** The duel trigger keeps its announced line.\n').length === 0,
        '#11252: the article form (`built from the #N`) declines too — the bounded article filler is the #10147 precedent, one word wide')
    ok(parseGaps('## Honest gaps\n- **The flank wave was scoped, then built from a ladder item nobody numbered.** The wave still owes its trigger pin.\n').length === 1,
        '#11252 boundary (#961 anchor law): `built from` with NO adjacent hash names nothing — it stays an open gap; the receipt idiom must not eat honest work')
    ok(parseGaps('## Honest gaps\n- **The fix was built from scratch after the audit closed the ticket.** The gap it names is still open.\n').length === 1,
        '#11252 boundary: `built from scratch` is prose, not a receipt — the bullet survives')
    ok(parseGaps('## Honest gaps\n- The depth band\'s far edge still owes a readable-fighter proof on real keys.\n').length === 1,
        '#11252 boundary: a real open gap survives — the new clause removes phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/DoubleDragon/README.md')).some((g) => /built from #11139 item 3/i.test(g)),
        '#11252: DoubleDragon\'s Round 33 build-receipt bullet declines on the real README — the phantom `KICK DOUBLE DRAGON 0` can never re-enter')
}
// ---- #11394: the bold-struck receipt — the eighteenth shape -------------------
// Dogfight's shipped steering fix (#11230, QA lane studio, 2026-12-26) records
// itself as `**~~The phone's steering half is invisible at rest.~~** Fixed
// (#11230 gap 3, …)` — the bold wrapper defeats the leading-`~~` strikethrough
// law, and the word-then-paren-hash `Fixed (#N` form matches no claim law (the
// paren family had CLOSED/SHIPPED only, the "by" law demands its preposition,
// the colon law demands `FIXED:`). The receipt parsed as gap 0 and slot b's
// never-dry kick answered `KICK WWI DOGFIGHT 0 weak` (2026-12-26; the
// #961/…/#11252 lineage, eighteenth shape). Two laws off the one measured
// idiom: the strikethrough law accepts the bold-wrapped strike, and
// `FIXED (#\d+` joins the paren family. The #961 anchor law stands.
{
    ok(parseGaps('## Honest gaps\n- **~~The phone\'s steering half is invisible at rest.~~** Fixed (#11230 gap 3, QA lane studio, 2026-12-26): the FLOAT stick\'s well floors the stick zone under the ring.\n').length === 0,
        '#11394: the bold-struck receipt (`**~~…~~** Fixed (#N …)`) declines — Dogfight\'s shipped steering bullet must not phantom-kick `KICK WWI DOGFIGHT 0 weak`')
    ok(parseGaps('## Honest gaps\n- **The steering half is invisible at rest.** Fixed (#11230): the well floors the stick zone.\n').length === 0,
        '#11394: the FIXED-paren law works without the strike — `Fixed (#N` joins CLOSED/SHIPPED in the paren family')
    ok(parseGaps('## Honest gaps\n- **~~The old title~~** The prose stays as history.\n').length === 0,
        '#11394 boundary: a bold-wrapped strike needs no anchor — struck means resolved, the same as the bare `~~` law always has')
    ok(parseGaps('## Honest gaps\n- **The engine boil is fixed by feel alone — no issue to close.** The number is still owed.\n').length === 1,
        '#11394 boundary (#961 law): `fixed by` with NO `(#\\d+` anchor names nothing — it stays an open gap; the new law must not eat honest work')
    ok(parseGaps('## Honest gaps\n- The depth band\'s far edge still owes a readable-fighter proof on real keys.\n').length === 1,
        '#11394 boundary: a real open gap survives — the two laws remove phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/Dogfight/README.md')).some((g) => /invisible at rest/i.test(g)),
        '#11394: Dogfight\'s shipped steering receipt declines on the real README — the phantom `KICK WWI DOGFIGHT 0 weak` can never re-enter')
}
// ---- #10767: the BUILT paren form — the thirteenth shape ---------------------
// Galaga's honest-gaps list (scout round 1, #10716, 2026-12-24) records two
// shipped bullets as `**The run ended at stage three — BUILT (#10716).**` and
// `**No Challenging Stage — BUILT (#10736).**` (L98/L103): BUILT is the repo's
// ship verb in TidalRush's changelog too (`BUILT (#N, …)`, L4049+), but the
// claim-word vocabulary knows CLOSED/SHIPPED/FIXED/STRUCK and not BUILT, so
// both bullets survived parseGaps as phantom gaps — idle-kick answered
// `KICK GALAGA 0 weak` and weakestStage scored the phantoms as unowned gaps
// (observed 2026-12-24, slot b; the #3672/#3813/#7870/#9961/#9966/#10035/
// #10136/#10147/#10449/#10509/#10666 lineage). The law is the #9966 FIXED
// shape scoped to the MEASURED PAREN form: `BUILT` + `(#\d+` declines anywhere
// in the bullet (Galaga's forms sit mid-bullet inside the bold heading;
// TidalRush's comma form opens the same paren). The #961 anchor law stands —
// a bare `BUILT (` with no hash names nothing.
{
    ok(parseGaps('## Honest gaps\n- **The run ended at stage three — BUILT (#10716).** The original\'s convoy loop never ends; the scripts now cycle and the Hall of Fame records every run.\n').length === 0,
        '#10767: the BUILT paren closure (`… — BUILT (#NNNN).`) declines — Galaga\'s shipped stage-cycle bullet must not phantom-kick `KICK GALAGA 0 weak`')
    ok(parseGaps('## Honest gaps\n- **BUILT (#9141, same session).** The phone legs grew a real hull.\n').length === 0,
        '#10767: the TidalRush comma form (`BUILT (#N, …)`) declines under the same paren-open law — the vocabulary gap was never Galaga-only')
    ok(parseGaps('## Honest gaps\n- **BUILT (see the changelog).** The hull is still owed — the word names no issue.\n').length === 1,
        '#10767 boundary (#961 law): a bare `BUILT (` with NO `#\\d+` names nothing by design — it stays an open gap; the decline must not eat honest work')
    ok(parseGaps('## Honest gaps\n- **The crest scan on the plateau lip is still owed.** No pass has walked it on real keys.\n').length === 1,
        '#10767 boundary: a real open gap survives — the new clause removes phantoms and nothing else')
}
{
    // The phantoms on the real README. The pins assert the phantoms' ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/Galaga/README.md')).some((g) => /run ended at stage three/i.test(g)),
        '#10767: Galaga\'s shipped stage-cycle bullet (BUILT paren form) declines on the real README — phantom 1 of 2 can never re-enter')
    ok(!parseGaps(read('src/games/Galaga/README.md')).some((g) => /No Challenging Stage/i.test(g)),
        '#10767: Galaga\'s shipped challenge-stage bullet declines on the real README — phantom 2 of 2 can never re-enter, so weakestStage no longer scores the phantoms as GALAGA gaps')
}
// ---- #10800: the BUILT phrase window — the fourteenth shape ------------------
// IronKeep's scout-round-1 receipt (#10782, 2026-12-24) closes its secret-walls
// bullet with `**Top gap — BUILT in this PR (#10782): one bump-open seam per
// hall …**`: BUILT and the anchor sit 12 chars apart, so #10767's adjacent
// `BUILT \(#\d+` missed it — the shipped bullet survived parseGaps as gap 0 and
// idle-kick answered `KICK IRONKEEP 0 weak` (observed ~15:45Z, forge slot d;
// the #961/…/#10767 lineage). The window law: `BUILT` + up to four plain words
// + `(#\d+` declines; the adjacent form, the comma form and the bare-`BUILT (`
// boundary are pinned above — the window's edges are pinned here, and the real
// README below.
{
    ok(parseGaps('## Honest gaps\n- **No secret walls, no hidden rooms.** Every wall was uniform and solid — **Top gap — BUILT in this PR (#10782): one bump-open seam per hall.**\n').length === 0,
        '#10800: the interposed-phrase receipt (`BUILT in this PR (#N)`) declines — IronKeep\'s shipped secret-seams bullet must not phantom-kick `KICK IRONKEEP 0 weak`')
    ok(parseGaps('## Honest gaps\n- **BUILT in the armoury PR (#10782): the seams now open.**\n').length === 0,
        '#10800 boundary (near edge): four plain words between BUILT and the anchor still decline — the measured window is {0,4}, not {0,3}')
    ok(parseGaps('## Honest gaps\n- **BUILT on the plan but not the crypt (#7294) — the stair is still dark.**\n').length === 1,
        '#10800 boundary (far edge): five plain words between BUILT and the anchor is prose, not a receipt — honest work survives')
    ok(!parseGaps(read('src/games/IronKeep/README.md')).some((g) => /No secret walls/i.test(g)),
        '#10800: IronKeep\'s secret-walls receipt declines on the real README — the phantom can never re-enter')
}

// #10876 (idle-kick phantom-kicks MOMENTUM RUNNER 0 weak): the scout-round-1
// receipt (#10785/#10790) closed its two shipped bullets in notations no law
// knew, and idle-kick answered `KICK MOMENTUM RUNNER 0 weak` over the two
// phantoms — fifteenth and sixteenth shapes of the #961/…/#10800 lineage.
// Both edges of both laws pinned here (the measured one and a near-miss that
// stays prose), plus the real MomentumRunner README so the phantoms can never
// re-enter.
{
    ok(parseGaps('## Honest gaps\n- **The run has no clock.** BUILT this session: the HUD TIME chip, the goal-card ' +
        'sector count and the run clock itself, all measured against the original. (#10785).\n').length === 0,
        '#10876 Law A: BUILT-this-session receipt + a #number anchor anywhere in the bullet declines — the measured ' +
        'phantom (anchor at char 409 of 417, 14 words past the verb) never re-enters')
    ok(parseGaps('## Honest gaps\n- **Portrait phones stacked the HUD chips.** FIXED in the same PR: the chips ' +
        'restack under 480px wide.\n').length === 0,
        '#10876 Law B: FIXED-in-the-same-PR declines without a hash — the PR carrying the bullet is the anchor (#6989 precedent)')
    ok(parseGaps('## Honest gaps\n- **The run has no clock.** BUILT this session: the HUD TIME chip.\n').length === 1,
        '#10876 Law A boundary (#961): the session phrase with no anchor names nothing and stays a gap')
    ok(parseGaps('## Honest gaps\n- **The run has no clock.** BUILT during this session, after the audit sweep landed: ' +
        'the HUD TIME chip. (#10785).\n').length === 1,
        '#10876 near-miss: a window around the phrase is prose under both laws and stays a gap')
    ok(parseGaps('## Honest gaps\n- **HUD chip.** BUILT the same PR (#10877) — honest follow-up.\n').length === 0,
        '#10876: BUILT-the-same-PR + anchor declines regardless of word distance')
    ok(parseGaps('## Honest gaps\n- **Goal card.** CLOSED in the same PR as the fix it measures.\n').length === 0,
        '#10876: CLOSED-in-the-same-PR declines without a hash')
    ok(!parseGaps(read('src/games/MomentumRunner/README.md')).some((g) => /no clock|stacked the HUD/i.test(g)),
        "#10876: MomentumRunner's two shipped bullets decline on the real README — the phantom-kick can never recur")
}
ok(heldDirs(GS, [{ labels: ['building-qa'], title: 'QA — HELD GAME: polish pass',
    body: 'PONG scores 2 but held; Adventure is gap-free — SSX/Emberwood/COMET/Myst gap-free' }]).join() === 'Held',
'#2571: heldDirs matches TITLES only — a why-weakest body that verbatim-names skipped titles must not phantom-hold them')

// ---- the mechanical gap-id channel (#8721) --------------------------------
// #8624 (owner of `gap: CometDriftHD#0`) carries `waiting-jon` + `lane:games`
// and a title about the crest law — invisible to the qaIssues filter AND to
// ownsGap's wording match, so idle-kick answered `KICK COMET DRIFT HD 0` for
// a gap an open issue already owns. The stages now also consult mechanical
// `gap: <Dir>#<n>` ids (gapdedup's parseGapId) over ALL open issues: the id
// channel may only ADD ownership (#3074 direction), never rekindle.
const idIssue = (n, id) => ({ number: n, title: 'the crest law needs a ruling',
    labels: ['waiting-jon', 'lane:games'],
    body: 'context prose that never quotes the gap words\n\ngap: ' + id + '\n' })
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: ['a', 'b'] },
], qaIssues: [], heldDirs: [], allIssues: [idIssue(8624, 'Pong#0')] })?.gap === 'b',
'#8721: a `gap: Pong#0` id on ANY open issue owns gap 0 — the weakest pick skips to the next unowned gap')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: ['a', 'b'] },
], qaIssues: [], heldDirs: [], allIssues: [idIssue(8625, 'Pong#0'), idIssue(8626, 'Pong#1')] }) === null,
'#8721: every gap id-owned means nothing is weak — STOP stays legal')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: ['a', 'b'] },
], qaIssues: [], heldDirs: [], allIssues: [idIssue(8627, 'pong#0')] })?.gap === 'b',
'#8721: dir matching is case-insensitive (the parseGapId law) — `gap: pong#0` owns PONG gap 0')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: ['a', 'b'] },
], qaIssues: [], heldDirs: [], allIssues: [idIssue(8628, 'Adventure#0')] })?.gap === 'a',
'#8721 boundary: another game\'s id owns nothing here — the id channel is per-dir, not a blanket hold')
ok(weakestStage({ games: [
    { dir: 'Pong', label: 'PONG', gaps: ['a', 'b'] },
], qaIssues: [], heldDirs: [], allIssues: [{ number: 8629, title: 'x', body: 'no id line at all' }] })?.gap === 'a',
'#8721 boundary: an issue without a `gap:` id line owns nothing (fail open)')

// ---- #11856: the waiting-jon owners channel + whole-bullet disproof --------
// The picker fired `KICK COMET DRIFT HD 1` on slot c 2026-12-27 against a gap
// DOUBLY owned: #8624 (`waiting-jon` — but its stale `gap: CometDriftHD#0` id
// names ruled-out gap 0, never the phone-legs gap) AND the README's own
// do-not-claim record, which sat at char 2890 of a 4042-char bullet — past
// every 400-char head window. Two declines: (1) a gap whose owning issue
// carries `waiting-jon` is owned until Jon answers; (2) a bullet recording
// disproof/do-not-claim names nothing, wherever in the bullet the record sits.
// The id channel and claimsClosure (sweep-only) are untouched — the #8721
// fixtures above still pin those.
{
    // ownsGap needs the folded game name + a 40-char verbatim handle, so every
    // owner fixture quotes the gap's head verbatim (the folded 40-char handle
    // survives inside the quoted span).
    const PHONE = 'the phone legs render a broken frame, and the phone audit cannot see it — the renderer seat stands owed'
    const PHONE_QUOTE = PHONE.slice(0, 60)
    const GAPS = { 'COMET DRIFT HD': [PHONE] }
    const jonOwner = [{ number: 8624, title: 'POLISH — COMET DRIFT HD: the crest law waits on Jon',
        body: `this issue owns the phone-frame bullet: "${PHONE_QUOTE}..." is parked until Jon answers`,
        labels: ['waiting-jon', 'lane:games'] }]
    ok(flagshipStage({ gapsByGame: GAPS, qaIssues: [], jonIssues: jonOwner }) === null,
        '#11856: a waiting-jon owner (title/body channel) declines the gap its words name — no phantom `KICK COMET DRIFT HD 1`')
    ok(flagshipStage({ gapsByGame: GAPS, qaIssues: [], jonIssues: [] })?.game === 'COMET DRIFT HD',
        '#11856 boundary: with no owners the real open gap still kicks — the declines remove owned work and nothing else')
    const parked = [{ number: 9000, title: 'POLISH — TIDY BOT: which palette',
        body: 'a parked question about another game entirely', labels: ['waiting-jon', 'question'] }]
    ok(flagshipStage({ gapsByGame: GAPS, qaIssues: [], jonIssues: parked })?.game === 'COMET DRIFT HD',
        '#11856 boundary: a waiting-jon issue that owns nothing declines NOTHING (#3074: ownership may only grow)')
    ok(qaIdleStage({ issues: [...jonOwner], gapsByGame: GAPS }) === null,
        '#11856: qaIdleStage feeds the full issue list through the jon channel too')
}
{
    // The whole-bullet disproof law — the record's POSITION inside the bullet
    // must not matter (the phone-legs bullet carried it at char 2890).
    const deep = '- **The phone audit stands.** ' + 'filler prose. '.repeat(40) + 'The mechanical work is disproven, not undone — do not re-file or re-claim this gap.'
    ok(parseGaps('## Honest gaps\n' + deep + '\n').length === 0,
        '#11856: a disproof record DEEP in a bullet declines — whole-bullet law, past every 400-char head window')
    ok(parseGaps('## Honest gaps\n- **The crest scan is still owed.** No pass has walked it, and nothing rules it out.\n').length === 1,
        '#11856 boundary: a real open gap survives — the declines remove phantoms and nothing else')
    ok(!parseGaps(read('src/games/CometDriftHD/README.md')).some((g) => /phone legs render a broken frame/i.test(g)),
        '#11856: CometDriftHD\'s phone-legs bullet declines on the real README — the phantom `KICK COMET DRIFT HD 1` can never re-enter')
}
{
    // #11963: the disproof-record IDIOM the scout playbook writes — a bullet
    // that LEADS with `CHASED AND RULED OUT` is a record, not a gap. Measured
    // 2026-12-27: CometDriftHD's Honest gaps carried exactly two such records
    // and flagshipStage fired `KICK COMET DRIFT HD 1` on a spent shelf.
    const slab = '- **CHASED AND RULED OUT (#11654, studio 2026-12-26 — scout round 26): the watch-seat "black slab".** '
        + 'filler prose. '.repeat(40) + 'Do not re-chase the slab without new evidence.'
    ok(parseGaps('## Honest gaps\n' + slab + '\n').length === 0,
        '#11963: a CHASED AND RULED OUT record declines — the head declaration is the marker, the deep do-not-re-chase law is seen whole-bullet')
    ok(parseGaps('## Honest gaps\n- **CHASED AND RULED OUT (slot b 2026-12-27 — scout round 28, SCOUT #11937): fresh player legs, found 0.** played as a player, refuted.\n').length === 0,
        '#11963: the idiom declines without a deep record too — the declaration leads, the parenthetical is volatile wrapping (#11306)')
    // The #11856 verb gap, pinned on its own: `chase` joins file|claim.
    ok(parseGaps('## Honest gaps\n- **The slab theory.** ' + 'filler prose. '.repeat(40) + 'Do not re-chase without new evidence.\n').length === 0,
        '#11963: do-not-re-CHASE deep in a bullet declines — the #11856 verb law extended, no head declaration needed')
    ok(parseGaps('## Honest gaps\n- The crest law was chased and ruled out as a theory, but the scan itself is still owed.\n').length === 1,
        '#11963 boundary: a mid-bullet "chased and ruled out" phrase WITHOUT the head declaration stays a gap — the declaration must LEAD')
    ok(parseGaps('## Honest gaps\n- The chase camera\'s crest law scans only forward — lift behind the crest.\n').length === 1,
        '#11963 boundary: the bare word "chase" never declines — the chase camera stays a gap')
    const cdGaps = parseGaps(read('src/games/CometDriftHD/README.md'))
    ok(cdGaps.every((g) => !/^\*{0,2}CHASED AND RULED OUT\b/i.test(g.trim()) && !/do not re-chase/i.test(g)),
        '#11963: no disproof record survives parseGaps on the real CometDriftHD README — the phantom kick cannot re-enter (a real bullet added later still passes; another record fails)')
    // The scout-round CLOSURE record — the same session measured a second
    // phantom one step behind: PickRush's gap 0.
    ok(parseGaps('## Honest gaps\n- The race was invisible mid-shift (#11943, scout round 1) — **CLOSED by the scout\'s build**: the marquee promises RACE THE FOREMAN, but the floor only ever showed the SHARED line total.\n').length === 0,
        '#11963: a scout-round closure record declines — (#N, scout round N) — **CLOSED by …** is shipped history; the round label is wrapping, the bold CLOSED is the declaration')
    ok(parseGaps('## Honest gaps\n- **OPEN** (scout round 1, #11943): the phone pad\'s A face reads FIRE — the game\'s own verb is GRAB.\n').length === 1,
        '#11963 boundary: an OPEN scout-round record still scores — the declaration must be a CLOSURE word, the shape alone declines nothing')
    const prGaps = parseGaps(read('src/games/PickRush/README.md'))
    // #12243 shipped PickRush's last honest OPEN gap — the real-README
    // OPEN-survival half of this pin was measuring the shelf's STATE, not the
    // law (the law lives in the synthetic pins above: an OPEN record survives
    // the decline, a closure record does not). The state-independent law that
    // remains: no closure record survives parseGaps on the real README — the
    // picker can never land on shipped history; an exhausted honest-gap list
    // declines the never-dry rung and the picker rotates (#7294), which is the
    // designed behavior for an empty list, not a dead shelf.
    ok(prGaps.every((g) => !/\(\s*#\d+[^)]*\bscout round \d+[^)]*\)\s*[—–-]\s*\*\*(?:CLOSED|FIXED|SHIPPED)\b/i.test(g)),
        '#11963: on the real PickRush README the closure record is gone — parseGaps declines shipped history; the OPEN-survival law is pinned synthetically above (a real bullet added later still passes; another closure record fails)')
}
// ---- #12139: the FOUND-AND-BUILT heading declaration — the nineteenth shape ----
// DoubleDragon's Round 43 scout record (2026-12-27, scout #12029, slot c,
// SOUND lens) heads its bullet `**Round 43 (…) — one real gap found and
// built: the blue seat's death cry. Found: 1.**` — the heading declares its
// find was BUILT and the colon clause names it. Every BUILT law demands a
// `#\d+` anchor the idiom never writes (no paren, no "built from"), and the
// found-count law (#10666) is bounded to the literal 0 (#9966's measured
// law: a nonzero count is never a receipt) — but the nonzero `Found: 1.`
// here completes a declaration that already says the find was built, which
// is shipped history by the section's own title ("the whole commission
// shipped; what's still short"). The receipt parsed as gap 0 and idle-kick
// answered `KICK DOUBLE DRAGON 0` (observed 2026-12-28 ~05:55Z; the warden's
// tick read the same phantom into the session prompts — the third slot-c
// misfire after #10136/#10449, and the next kicked lane would have filed
// POLISH against completed work). The law is HEADING-SCOPED on purpose: the
// bold heading is the record's declaration, and `found and built` inside it
// is build-report vocabulary; the same phrase in a bullet's PROSE merely
// mentions a past build and stays a gap (an anywhere-scoped law would
// phantom-reject exactly that bullet — the #10509 lead-scoping precedent).
// Repo-wide sweep measured the blast radius at exactly the one phantom
// (Round 29's twin idiom was already declined by the #10876 session-phrase
// law).
{
    ok(parseGaps('## Honest gaps\n- **Round 43 (2026-12-27, scout #12029, slot c, played as a player, SOUND lens) — one real gap found and built: the blue seat\'s death cry. Found: 1.** The sound surface was audited against the events the sim pushes; the orphan `die` key never fired, so every Billy death was a pad rumble with no sound.\n').length === 0,
        '#12139: the found-and-built heading declaration declines — the shipped Round 43 receipt must not phantom-kick `KICK DOUBLE DRAGON 0`')
    ok(parseGaps('## Honest gaps\n- **The red seat\'s death cry is still owed.** Round 43 found and built the blue seat\'s, but the same orphan-key audit never walked the red seat — the gap stands.\n').length === 1,
        '#12139 boundary: `found and built` in a bullet\'s PROSE merely mentions a past build — the open gap survives; a whole-bullet law would phantom-reject exactly this bullet')
    ok(parseGaps('## Honest gaps\n- Round 44 found and built the cry, and the record stands as history — written without a bold heading.\n').length === 1,
        '#12139 boundary: the law is bold-heading-scoped — the same phrase with NO heading declaration is fail-open (a non-bold record is a new shape, never a blanket decline)')
    ok(parseGaps('## Honest gaps\n- **The crest scan on the plateau lip is still owed.** No pass has walked it on real keys.\n').length === 1,
        '#12139 boundary: a real open gap survives — the new clause removes phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/DoubleDragon/README.md')).some((g) => /found and built/i.test(g)),
        '#12139: DoubleDragon\'s Round 43 build receipt declines on the real README — the phantom `KICK DOUBLE DRAGON 0` can never re-enter')
}

// ---- #13174: the BUILT-HERE heading declaration — the twentieth shape ----
// DoubleDragon's Round 47 scout record (2027-01-01, scout #13160, slot a)
// heads its bullet `**Round 47 (…) — one gap, built here. … Found: 1.**` —
// the lead clause declares the round's own find was built inside the round.
// No existing law reaches the idiom: #12139 needs the literal `found and
// built` (this writes `gap, built here`), and every anchored BUILT law
// demands a `#\d+` the receipt never gives. The receipt parsed as gap 0 and
// the picker phantomed `KICK DOUBLE DRAGON 0` (issue #13174). The law is
// HEADING-SCOPED and COUNT-ANCHORED on purpose (the #12139 scoping law):
// count + `gaps?` within 32 chars of the built-verb, no `.`/`;` boundary
// and no `not` between — negation survives, a no-heading bullet is
// fail-open, and `one gap open: …` (no verb) still scores. Repo-wide sweep
// measured the blast radius at exactly the one phantom; Round 45's partial
// receipt sits behind a period boundary (and is already declined by the
// #11394 BUILT-(`#N`) law via its nested `STRUCK — built this session
// (#12682)`), so the new law stays away from it either way.
{
    ok(parseGaps('## Honest gaps\n- **Round 47 (2027-01-01, scout #13160, slot a, played as a player) — one gap, built here. The stage-clear banner\'s next-stage line rode on the street\'s own signage; the caption now rides below the board. Found: 1.** Played: desktop 1280×720 on real keys, zero pageerrors.\n').length === 0,
        '#13174: the built-here heading declaration declines — the shipped Round 47 receipt must not phantom-kick `KICK DOUBLE DRAGON 0`')
    ok(parseGaps('## Honest gaps\n- **Round 48 (2027-01-02, scout #13200, slot a) — one gap open: the stage-2 ladder clip on the phone leg. No fix landed.** No pass has re-walked it on real keys.\n').length === 1,
        '#13174 boundary: `one gap open: …` is a live gap — a count with no built-verb still scores')
    ok(parseGaps('## Honest gaps\n- **Two gaps, not built here — the wave-3 spawner and the boss entry clip are both owed.**\n').length === 1,
        '#13174 boundary: `two gaps, not built here` — the negation guard keeps an open receipt scoring even when the count precedes the verb phrase')
    ok(parseGaps('## Honest gaps\n- **OPEN (scout round 12, #13100) — gap 2, not built here: the tidal surge timing is still owed.**\n').length === 1,
        '#13174 boundary: the TidalRush OPEN shape (`gap 2, not built here`) survives — noun-first count and negation are both out of the law\'s reach')
    ok(parseGaps('## Honest gaps\n- Round 47 found one gap and built it here, written without a bold heading.\n').length === 1,
        '#13174 boundary: the law is bold-heading-scoped — the same phrase with NO heading declaration is fail-open (the #12139 scoping law)')
    ok(parseGaps('## Honest gaps\n- **The crest scan on the plateau lip is still owed.** No pass has walked it on real keys.\n').length === 1,
        '#13174 boundary: a real open gap survives — the new clause removes phantoms and nothing else')
}
{
    // The phantom on the real README. The pin asserts the phantom's ABSENCE,
    // not a gap count — the honest list moves as rounds ship, but a declined
    // phantom must never re-enter.
    ok(!parseGaps(read('src/games/DoubleDragon/README.md')).some((g) => /Round 47/i.test(g) && /built here/i.test(g)),
        '#13174: DoubleDragon\'s Round 47 build receipt declines on the real README — the phantom `KICK DOUBLE DRAGON 0` can never re-enter')
}

// ------------------------------------------------------ jonq pure fixtures ----
// #8424: ask now carries a plain title and a one-sentence recommendation, so
// every fixture passes those too — each one must trip exactly the rule it
// names (a fixture that only "fails" for missing fields proves nothing).
{
    const dry = validateAsk({ lane: 'games', title: 'Which game should we build next?', question: 'The queue is empty — what should we build next?', options: ['a', 'b'], defaultText: 'a', recommendText: 'Pick the oldest gap.' })
    ok(dry.length > 0 && dry.some((e) => /dry queue/.test(e)),
        'jonq must refuse a dry-queue question (#1571) — by that rule, not the shape rules')
}
{
    const next = validateAsk({ lane: 'games', title: 'What is the next build decision?', question: 'What next, boss?', options: ['a', 'b'], defaultText: 'a', recommendText: 'Pick the oldest gap.' })
    ok(next.length > 0 && next.some((e) => /dry queue/.test(e)),
        '"what next" is the dry shape too')
}
ok(validateAsk({ lane: 'games', title: 'Keep the duplicate rider body, or fetch a sixth one?', question: 'SSX rider 5 body — keep the duplicate or fetch a sixth CC0 body?', options: ['Keep the duplicate: no new download, the body stays as-is.', 'Fetch a sixth CC0 body: a fresh asset, one more file to check.'], defaultText: 'keep it', recommendText: 'Keep the duplicate — it already plays and costs nothing.' }).length === 0,
'a real decision must still pass (the refusal must not eat honest asks)')
const now = new Date('2026-11-04T12:00:00Z')
ok(titleAskBlocked([{ labels: ['question', 'lane:games'], title: 'New flagship title?', body: 'x', created_at: '2026-11-01T00:00:00Z' }], 'games', now),
'a title ask from this week blocks the lane')
ok(!titleAskBlocked([{ labels: ['question', 'lane:games'], title: 'New flagship title?', body: 'x', created_at: '2026-10-01T00:00:00Z' }], 'games', now),
'older than the cap re-opens the lane')
ok(!titleAskBlocked([{ labels: ['question', 'lane:qa'], title: 'New flagship title?', body: 'x', created_at: '2026-11-01T00:00:00Z' }], 'games', now),
'the cap is per lane')
ok(unlabeledQuestions([
    { number: 1, state: 'open', labels: ['game-queue'], body: 'do a thing\n\n**Default:** just do it', comments: [] },
    { number: 2, state: 'open', labels: ['question'], body: '**Default:** fine', comments: [] },
    { number: 3, state: 'open', labels: [], body: 'no markers here', comments: [] },
    { number: 4, state: 'open', labels: [], body: '**Default:** y', comments: [{ body: UNLABELED_FLAG + ' — see #1571' }] },
]).map((i) => i.number).join() === '1',
'unlabeledQuestions flags Default:-without-label once and only once')

// ----------------------------------------------------- registry (the shelf) ----
const shelf = parseRegistry(registry)
ok(shelf.length >= 50, `the registry enumerates the shelf (${shelf.length} titles — fewer means the parser broke)`)
// #3479: the loose floor hid a parser that silently dropped every DEFAULT import
// (`import DefenderGame from '../games/Defender'`) — 21 titles vanished off the
// never-dry shelf while this check stayed green. Cross-check against the source
// text itself: every dir ANY import style references must be enumerated.
const referenced = new Set([...registry.matchAll(/['"]\.\.\/games\/([\w]+)['"]/g)].map((m) => m[1]))
const parsedDirs = new Set(shelf.map((g) => g.dir))
const missing = [...referenced].filter((d) => !parsedDirs.has(d))
ok(missing.length === 0, `parseRegistry enumerates every imported dir (${missing.length} missing: ${missing.slice(0, 5).join(', ')})`)
ok(shelf.some((g) => g.dir === 'Defender' && g.label) && shelf.some((g) => g.dir === 'Adventure' && g.label),
'the shelf carries the static default imports (Defender, Adventure) — the #3479 hole')
ok(shelf.some((g) => g.label === 'SSX') && shelf.some((g) => g.dir === 'CometDrift' && g.label),
'the shelf carries labels so feedback naming a game counts toward weakness')

console.log(`neverbudry: ${pass} ok / ${fails.length} fail`)
for (const f of fails) console.log(`  FAIL ${f}`)

// --------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutant') || process.argv.includes('--mutate')) {
    const spec = {
        forge: [forgeMd, [rungPresent, rungAfterFlagship, stopOnFlagshipsGone, rungDemands]],
        kick: [kick, [kickWired]],
        idleLib: [idleLib, [idleExports, idleDeclinesFrozen, idleDeclinesPhantom, idleDeclinesQaPass, idleParsesDefaults, idleDeclinesDisproof, idleDeclinesScoutClosure, idleTakesJonOwners]],
        warden: [warden, [wardenNeverAsks, wardenNeverDryRung]],
        jonqLib: [jonqLib, [jonqRefusesDry, jonqCapsTitle, flagIsRobotShaped]],
        jonqCli: [jonqCli, [cliChecksCap, sweepFlagsUnlabeled]],
        pkg: [pkg, [(t) => aliasWired(t, checksTable)]],
        table: [checksTable, [(t) => aliasWired(pkg, t)]],
    }
    const mutants = [
        ['LANES.md rung deleted', 'forge', (t) => t.replace(/\*\*NEVER RUN DRY[\s\S]*?not a question\)\./, '(rung deleted)')],
        ['rung moved before flagship stage', 'forge', (t) => t.replace('Never idle the builder (#841)', 'NEVER RUN DRY (#1571) placeholder')],
        ['old dry STOP restored', 'forge', (t) => t + "\nOnly when every flagship's every gap is owned may you STOP — say so in STATE.md and exit.\n"],
        ['why-weakest bar removed', 'forge', (t) => t.replace(/why-weakest/g, 'nice')],
        ['idle-kick stops at flagships', 'kick', (t) => t.replace(/\n\s*\|\| weakestStage\([\s\S]*?\)\n/, '\n')],
        ['waiting-jon filter removed (#3074)', 'idleLib', (t) => t.replace("includes('waiting-jon')", "includes('never-jon')")],
        ['phantom-meta decline removed (#3981)', 'idleLib', (t) => t.replace("if (/idle-kick/i.test(q.title || '') || /\\bKICK\\s+[A-Z0-9]/.test(q.title || '')) return false", '')],
        ['QA work-item decline removed (#2910)', 'idleLib', (t) => t.replace(/if \(\/\^QA\\s\*\[—–-\][\s\S]*?return false/, '')],
        ['disproof whole-bullet clause removed (#11856)', 'idleLib', (t) => t.replace('\\bdisproven\\b/i.test(g)', '\\brefuted\\b/i.test(g)')],
        ['do-not-re-claim clause removed (#11856)', 'idleLib', (t) => t.replace('\\bdo not re-(?:file|claim|chase)\\b/i.test(g)', '\\bnevermatches\\b/i.test(g)')],
        ['head-declaration decline removed (#11963)', 'idleLib', (t) => t.replace('^\\*{0,2}CHASED AND RULED OUT\\b/i.test(g.trim())', '^nevermatches\\b/i.test(g.trim())')],
        ['scout-round closure decline removed (#11963)', 'idleLib', (t) => t.replace('\\(\\s*#\\d+[^)]*\\bscout round \\d+[^)]*\\)\\s*[—–-]\\s*\\*\\*(?:CLOSED|FIXED|SHIPPED)\\b/i.test(g)', 'nevermatches.test(g)')],
        ['jon owners channel removed (#11856)', 'idleLib', (t) => t.replaceAll('qaIssues.concat(jonIssues)', 'qaIssues')],
        ['registry drops default imports (#3479)', 'idleLib', (t) => t.replace('(?:\\{[^}]*\\}|\\w+)', '(?:\\{[^}]*\\})')],
        ['warden files questions again', 'warden', (t) => t.replace('ACTIONS+=("questions:$N")', 'node "$REPO/scripts/jonq.mjs" ask --lane games --title t --question "queue empty, what next?" --option a --option b --default a; ACTIONS+=("questions:$N")')],
        ['warden forgets the rung', 'warden', (t) => t.replace(/IDLE NEVER-DRY KICK \(#869[^)]*\)/, 'IDLE FLAGSHIP KICK (#869)')],
        ['jonq accepts dry asks', 'jonqLib', (t) => t.replace("DRY_QUEUE_SHAPE.test(String(question || ''))", 'false')],
        ['title cap widened to forever', 'jonqLib', (t) => t.replace(/TITLE_ASK_DAYS\s*=\s*7/, 'TITLE_ASK_DAYS = 36500')],
        ['flag switched to JONQ: prefix', 'jonqLib', (t) => t.replace('FORGE: unlabeled question?', 'JONQ: unlabeled question?')],
        ['cli never consults the cap', 'jonqCli', (t) => t.replace('titleAskBlocked(recent, lane, now)', 'false')],
        ['sweep stops flagging unlabeled', 'jonqCli', (t) => t.replace('unlabeledQuestions([issue]).length', '0')],
        ['alias removed from package.json', 'pkg', (t) => t.replace(/"neverbudrycheck"\s*:\s*"[^"]*",?/, '')],
        ['CORE entry removed', 'table', (t) => t.replace(/'neverbudrycheck',?/, '')],
    ]
    let killed = 0
    for (const [name, key, mutate] of mutants) {
        const [text, laws] = spec[key]
        const broken = mutate(text)
        const dead = laws.some((L) => !L(broken))
        console.log(`${dead ? 'ok  ' : 'FAIL'} mutant ${dead ? 'killed' : 'SURVIVED'}: ${name}`)
        if (dead) killed++; else fails.push(`mutant survived: ${name}`)
    }
    console.log(`neverbudry mutants: ${killed}/${mutants.length} killed`)
}

if (fails.length) {
    process.exit(1)
}
