// JONQ — the questions-for-Jon protocol (#605), pinned offline.
//
//   npm run jonqcheck
//
// Two layers, like dailylogcheck:
//   A. scripts/lib/jonq.mjs (pure) — the body format round-trips, a question
//      only times out when it is genuinely past its deadline, Jon's word beats
//      his own default, the lane cap bites at 3, `halt` freezes, `steer`
//      ranks behind a corpse but ahead of `next`, and the idle order (#841)
//      puts the flagship polish stage behind the queue and ahead of STOP;
//   B. the wiring — warden.sh / forge.sh / forge-qa.sh / AGENTS.md /
//      LANES.md actually contain the gates the protocol promises (shell that
//      cannot run offline still gets a source-level tripwire: delete the halt
//      guard from warden.sh and this goes red).
//
// Mutant proof (the one required per LANES.md's harness rule): flip `isOverdue`'s
// comparison in scripts/lib/jonq.mjs (`>` -> `<`) -> OVERDUE cases go red.
// #8424 second proof: flip validateAsk's opener cap (`intro > 3` -> `> 4`) ->
// the four-sentence fixture goes red.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
    claimOrder, decide, defaultComment, formatQuestion, firstParagraph, halted, isAnswer,
    openQuestions, capReached, parseQuestion, steerIssue, validateAsk,
    AUDIT_SHAPE, countSentences, isDefaultNote, isLabelMissing, ledgerIdSet, noteStamp,
    techShapeHits, titleInternalHits,
} from './lib/jonq.mjs'
import { FLAGSHIPS, FLAGSHIP_DIRS, parseGaps, claimsClosure, ownsGap, flagshipStage, heldGames, qaIdleStage, neverDrySlots } from './lib/idle.mjs'
import { parseQuarantine as qpParse, invalidQuarantine as qpInvalid, isQuarantined } from './lib/quarantine.mjs'
const qp = { parseQuarantine: qpParse, invalidQuarantine: qpInvalid, isQuarantined }

const here = dirname(fileURLToPath(import.meta.url))
const read = (p) => readFileSync(join(here, p), 'utf8')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

const NOW = new Date('2026-10-20T12:00:00Z')
const iso = (d) => d.toISOString()
const Q = (n, over = {}) => ({
    number: n, author: 'jalfern', state: 'open', created_at: '2026-10-19T00:00:00Z',
    labels: ['waiting-jon', 'question', 'lane:games'],
    body: formatQuestion({
        lane: 'games', question: `rider body? q${n}`, options: ['keep the duplicate', 'fetch a sixth body'],
        recommendText: 'keep the duplicate — a sixth body costs art days',
        defaultText: 'keep the duplicate', now: NOW, ...over,
    }),
    comments: [],
})

// --- A. the pure protocol ----------------------------------------------
const body = formatQuestion({
    lane: 'games', question: 'Which rider-5 body?', options: ['keep the hooded duplicate', 'fetch a sixth CC0 body'],
    defaultText: 'keep the duplicate', now: NOW,
})
ok(body.includes('A) keep the hooded duplicate') && body.includes('B) fetch a sixth CC0 body'), 'options render A/B')
ok(body.includes('**Default:** keep the duplicate'), 'default line present')
ok(body.includes('**Deadline:** 2026-10-22T12:00:00.000Z'), 'deadline = now + 48 h (default)')
ok(body.includes('**Lane:** games'), 'lane line present')

const back = parseQuestion(body)
ok(back.defaultText === 'keep the duplicate', 'parse: default round-trips')
ok(back.options.length === 2 && back.options[1] === 'fetch a sixth CC0 body', 'parse: options round-trip')
ok(iso(back.deadline) === '2026-10-22T12:00:00.000Z', 'parse: deadline round-trips')
ok(back.lane === 'games', 'parse: lane round-trips')
ok(iso(parseQuestion(formatQuestion({ lane: 'qa', question: 'q', options: ['a', 'b'], defaultText: 'a', hours: 6, now: NOW })).deadline) === '2026-10-20T18:00:00.000Z', 'ask honors --hours')

// #8424: the body carries the recommendation and the details section.
const shaped = formatQuestion({
    lane: 'platform', question: 'Which digest time?', options: ['9am', '6pm'],
    recommendText: 'keep 9am — fresh news beats reach', details: 'the analytics issue is #8424',
    defaultText: 'keep 9am', now: NOW,
})
ok(shaped.includes('**Recommendation:** keep 9am — fresh news beats reach'), 'recommendation line renders (#8424)')
ok(shaped.indexOf('**Recommendation:**') < shaped.indexOf('**Default:**'), 'recommendation sits with the ask, above the default')
ok(shaped.includes('## Details for the forge') && shaped.includes('the analytics issue is #8424'), 'details section renders at the bottom (#8424)')
ok(parseQuestion(shaped).recommendation === 'keep 9am — fresh news beats reach', 'parse: recommendation round-trips')
ok(parseQuestion(formatQuestion({ lane: 'qa', question: 'q', options: ['a'], defaultText: 'a', now: NOW })).recommendation === null, 'parse: no recommendation line reads as null')

ok(validateAsk({ lane: 'games', question: 'q?', options: ['a'], defaultText: 'a' }).length > 0, 'refuses a one-option question (an order, not a decision)')
ok(validateAsk({ lane: 'games', question: 'q?', options: ['a', 'b'] }).length > 0, 'refuses a question with no Default')
ok(validateAsk({ lane: null, question: 'q?', options: ['a', 'b'], defaultText: 'a' }).length > 0, 'refuses a question with no lane')
ok(validateAsk({ lane: 'qa', title: 'Merge the rider fix?', question: 'q?', options: ['a', 'b'], defaultText: 'a', recommendText: 'merge it' }).length === 0, 'accepts a complete ask')

// #2176 clause 2: harness-only calls are the lane's, not Jon's — jonq refuses.
ok(validateAsk({ lane: 'games', title: 'Bump watchcheck timeout threshold?', question: 'CI chrome is flaky on the resume window; calibrate the timing budget?', options: ['a', 'b'], defaultText: 'a', recommendText: 'raise it' }).some((e) => e.includes('#2176')), '#2176 refuses a harness-only question (threshold/calibration/flaky)')
ok(validateAsk({ lane: 'platform', title: 'Quarantine a nightly check?', question: 'let the lane quarantine the check while it is fixed', options: ['a', 'b'], defaultText: 'a', recommendText: 'quarantine it' }).some((e) => e.includes('#2176')), '#2176 refuses a quarantine ask too')
ok(validateAsk({ lane: 'games', title: 'Unfreeze main by merging the fix?', question: 'the fix PR is static-green and mergeable; merge directly while main is frozen?', options: ['a', 'b'], defaultText: 'a', recommendText: 'merge it, the fix is green' }).length === 0, '#2176 refusal does not swallow a real merge-authority question')

// #8424: the readable question shape — refuse-and-rewrite at filing time.
// The base ask is what a clean filing looks like: plain title, three-sentence
// opener, outcome options, one-sentence recommendation, nothing technical.
{
    const base = {
        lane: 'platform', title: 'Should the daily digest go out at 9am or 6pm?',
        question: 'The digest ships every morning. Players asked when it arrives. Morning mail is stale by evening.',
        options: ['Keep 9am — fresh news, but the evening crowd misses it', 'Move to 6pm — everyone sees it, but the news is 9 hours old'],
        defaultText: 'keep 9am', recommendText: 'Keep 9am, because fresh news beats a wider audience.',
    }
    const errs = (over) => validateAsk({ ...base, ...over })
    ok(errs().length === 0, '#8424: a clean readable ask passes')
    ok(errs({ title: 'Fix the digest slice #8424' }).some((e) => e.includes('title')), '#8424: an issue number in the title is refused')
    ok(errs({ title: 'Strictness of the gate seat' }).some((e) => e.includes('forge word')), '#8424: forge words in the title are refused')
    ok(errs({ question: 'One. Two. Three. Four.' }).some((e) => e.includes('three sentences')), '#8424: a four-sentence opener is refused')
    ok(errs({ question: 'Main froze because of #2176.' }).some((e) => e.includes('Details for the forge')), '#8424: an issue link in the question is refused')
    ok(errs({ question: 'Edit scripts/lib/jonq.mjs to fix it.' }).some((e) => e.includes('Details for the forge')), '#8424: a file name in the question is refused')
    ok(errs({ options: ['Keep 9am.\nMove to 6pm.'] }).some((e) => e.includes('one line')), '#8424: multi-line options are refused')
    ok(errs({ recommendText: '' }).some((e) => e.includes('--recommend')), '#8424: a missing recommendation is refused')
    ok(errs({ recommendText: 'Merge it.\nThe test is green.' }).some((e) => e.includes('one sentence')), '#8424: a two-sentence recommendation is refused')
    ok(errs({ details: '#2176 — technical content rides here, outside the ask' }).length === 0, '#8424: details are optional and never validated')
}
// #8424 helpers, pinned individually
ok(countSentences('One. Two. Three.') === 3, 'countSentences counts simple sentences')
ok(countSentences('No period at all') === 1, 'countSentences: a text without a period is one sentence')
ok(countSentences('Use i.e. Latin vs. etc (Mr. Smith said no.)') === 1, 'countSentences: abbreviations and decimals do not split sentences')
ok(firstParagraph('Body one.\nBody two.\n\n## H\nMore') === 'Body one.\nBody two.', 'firstParagraph grabs the text before the first blank line')
ok(firstParagraph('Only a body') === 'Only a body', 'firstParagraph of a bodyless text is the body')
ok(titleInternalHits('Fix the slice #8424').includes('an issue number'), 'titleInternalHits finds issue numbers')
ok(titleInternalHits('the strictness of the seat').includes('the forge word "strictness"'), 'titleInternalHits finds forge words')
ok(titleInternalHits('A plain title?').length === 0, 'titleInternalHits is silent on plain titles')
ok(techShapeHits('Main froze because of #2176.').some((h) => h.includes('an issue link')), 'techShapeHits finds issue links')
ok(techShapeHits('Edit scripts/lib/jonq.mjs.').includes('a file name'), 'techShapeHits finds file names')
ok(techShapeHits('The run took 120000 ms.').includes('a long measurement number'), 'techShapeHits finds big measurements')
ok(techShapeHits('Plain prose, no numbers here.').length === 0, 'techShapeHits is silent on plain prose')

const LATE = new Date('2026-10-22T12:00:01Z')
ok(decide(Q(1), NOW).state === 'AWAITING', 'inside the deadline: AWAITING')
ok(decide(Q(2), LATE).state === 'OVERDUE', '1 s past the deadline: OVERDUE')
ok(decide(Q(3), new Date('2026-10-22T12:00:00Z')).state === 'AWAITING', 'exactly at the deadline is not yet OVERDUE (sweep defaults it next tick)')
ok(decide({ ...Q(4), comments: [{ author: 'jalfern', body: 'B — fetch it' }] }, LATE).state === 'ANSWERED', 'Jon replying after the deadline still wins: ANSWERED')
ok(decide({ ...Q(5), comments: [{ author: 'jalfern', body: 'A please' }] }, NOW).state === 'ANSWERED', 'Jon replying inside the deadline: ANSWERED')
for (const p of ['FORGE:', 'WARDEN:', 'QA:', 'QA (mini):']) {
    ok(decide({ ...Q(6), comments: [{ author: 'jalfern', body: `${p} noise` }] }, NOW).state === 'AWAITING', `robot comment "${p}…" is not an answer`)
}
// #1418: the slot-suffixed bot grammar false-closed #1403 — forge-claim.sh
// posts `FORGE (b): claimed …` AS jalfern, and a status comment once came in
// the comma form `FORGE (b), rule-4 …`. Every shape a lane writes must stay
// non-answer regardless of slot suffix or delimiter; Jon's bare replies must
// still parse. Author equality proves nothing (gh authenticates as jalfern).
for (const b of [
    'FORGE (a): claimed 2026-11-01T02:09Z — plan: jonq fix + jonqcheck fixtures',
    'FORGE (b), rule-4 count line — game code merged this session',
    'WARDEN (x): builder b idle, kicked a session',
    'QA (studio): checkpoint 2026-11-02T01:00Z',
    'FORGE (b): yielding to QA (studio)',
    'FORGE: no answer by 2026-11-03, took keep the duplicate',
    // #6586: the lane's own measured-data update false-closed that question
    // ANSWERED — a space inside the parens + prose after them, no delimiter.
    'FORGE (lane c) update, 2026-12-12 ~09:50Z — measured data for this question after the box closed',
    'FORGE (lane games)—note: the ladder stays open',
    'QA (gpu3090) checkpoint 2026-12-12 — 11 waiting',
]) {
    ok(!isAnswer({ body: b }), `#1418/#6586: bot shape not an answer: "${b.slice(0, 40)}…"`)
}
for (const b of ['A — cross-lane', 'B', 'yes — ship it', 'FORGE ahead, but take option B']) {
    ok(isAnswer({ body: b }), `#1418: Jon's prose still answers: "${b}"`)
}
ok(decide({ ...Q(60), comments: [{ author: 'jalfern', body: 'FORGE (b), rule-4 count line — game code merged' }] }, LATE).state === 'OVERDUE',
    '#1418: the exact #1403 victim event — a slot-prefixed comma comment does not steal Jon\'s decision; the overdue question defaults instead of false-closing ANSWERED')
ok(decide({ ...Q(61), comments: [{ author: 'jalfern', body: 'FORGE (lane c) update, 2026-12-12 ~09:50Z — measured data for this question after the box closed' }] }, NOW).state === 'AWAITING',
    '#6586: the exact #6586 victim event — the lane\'s own update comment is not an answer; the question stays AWAITING instead of false-closing ANSWERED')
// #3087: the audit family is robot bookkeeping too — the audit comments on
// #3054 ("AUDIT (Claude for Jon): …") closed that question as ANSWERED
// twice, #2844 carries the same shape, and #3968 has "TRIAGE (Claude for
// Jon, 2026-12-13): …". The attribution carries capitals, so AUDIT_SHAPE's
// parens class is `[^)]*`; the stamp is case-sensitive so Jon prose never
// becomes a robot, and Jon's OWN relay shapes stay answers.
for (const b of [
    'AUDIT (Claude for Jon): reopened. Jon didn\'t answer this question. The comment c…',
    'AUDIT (Claude for Jon): 2026-11-22. **Reopened.** This was closed as "Jon\'s reply…',
    'TRIAGE (Claude for Jon, 2026-12-13): this issue now owns the `missileplay` quarantine entry.',
    'AUDIT: a scope note with no attribution paren.',
]) {
    ok(!isAnswer({ body: b }), `#3087: the audit family is not an answer: "${b.slice(0, 40)}…"`)
}
ok(!AUDIT_SHAPE.test('Audit (scope): prose about an audit is not a robot stamp'), '#3087: the stamp is case-sensitive — Jon prose never becomes a robot')
for (const b of [
    'Jon (chat): B — bookend to 120s. The capstone gets the full run time back.',
    '**Jon\'s answer** (relayed by Claude for Jon, 2026-11-22): **Yes, Jon played all of it.**',
    'Jon (2026-11-28): **pause BERZERK.** Don\'t start it yet.',
]) {
    ok(isAnswer({ body: b }), `#3087: Jon's relay still answers: "${b.slice(0, 40)}…"`)
}
ok(decide({ ...Q(80), comments: [{ id: 1, author: 'jalfern', body: 'AUDIT (Claude for Jon): reopened. Jon didn\'t answer this question.' }] }, LATE).state === 'OVERDUE',
    '#3087: the exact #3054 victim event — the AUDIT note does not steal Jon\'s decision; the overdue question defaults instead of false-closing ANSWERED')
// #3087 fix 1: ledger provenance. An un-prefixed lane comment (#3079 class)
// is not shape-guessable — the ledger catches the factory's OWN writes by
// the id it recorded when it posted them, prefix or no prefix.
const bareNote = { id: 3079, author: 'jalfern', body: 'Slot b update for your decision, no new question: the anchor behind this question moved.' }
ok(isAnswer(bareNote), '#3079: a bare lane comment reads as an answer on shape alone — exactly why provenance must come from the ledger')
ok(!isAnswer(bareNote, ledgerIdSet([{ id: 3079 }])), '#3087: the same comment, ledgered by the factory at post time, is not an answer')
ok(decide({ ...Q(81), comments: [bareNote] }, LATE, ledgerIdSet([{ id: 3079 }])).state === 'OVERDUE', '#3087: a ledgered bare comment — the question defaults, not ANSWERED')
ok(decide({ ...Q(82), comments: [bareNote] }, LATE).state === 'ANSWERED', 'control: the same comment un-ledgered still reads as an answer — the ledger is the catcher, not the shape')
// The ledger hides factory comments from ANSWER detection only: the
// bookkeeping readers that exist to SEE them (isDefaultNote, the malformed
// and unlabeled-flag dedupes) must keep seeing them.
const defNote = { id: 99, author: 'jalfern', body: defaultComment('keep the duplicate', LATE) }
ok(isDefaultNote(defNote), 'isDefaultNote still sees the default note')
ok(decide({ ...Q(83), comments: [defNote] }, LATE, ledgerIdSet([{ id: 99 }])).state === 'DEFAULTED', 'a ledgered default note still reads DEFAULTED')
// #7856 — the sweep's un-park DELETE answers 404 when a relayed answer
// already dropped waiting-jon at the source. Only that one shape is
// swallowable; everything else must still throw so a dead tick stays visible.
ok(isLabelMissing({ stdout: 'gh: Label does not exist (HTTP 404)\n', stderr: '' }), '#7856: the gh CLI shape (stderr line) is missing-label')
ok(isLabelMissing({ stdout: '{"message":"Label does not exist","documentation_url":"x","status":404}', stderr: '' }), '#7856: the API body shape is missing-label')
ok(!isLabelMissing({ stdout: '', stderr: 'gh: HTTP 401: Bad credentials' }), '#7856: an auth failure is NOT missing-label — it must throw')
ok(!isLabelMissing({ stdout: 'gh: Not Found (HTTP 404)', stderr: '' }), '#7856: a different 404 (issue gone) is NOT missing-label — it must throw')
ok(!isLabelMissing(null) && !isLabelMissing({}), '#7856: no error / empty error is not missing-label')
// #3087 fix 2: `jonq.mjs note` stamps the #1418 robot grammar — the safe
// channel that replaces shape-guessing lane bookkeeping.
ok(noteStamp('games', 'the ladder stays open; no decision taken') === 'FORGE (games): the ladder stays open; no decision taken', 'noteStamp stamps the lane grammar')
ok(!isAnswer({ body: noteStamp('games', 'a factual update') }), 'a stamped note is not an answer')
ok(!isAnswer({ body: noteStamp('qa', 'a factual update') }), 'a stamped qa note is not an answer')
ok(decide({ ...Q(7), comments: [{ author: 'jalfern', body: defaultComment('keep the duplicate', LATE) }] }, LATE).state === 'DEFAULTED', 'a taken default reads DEFAULTED, not ANSWERED')
ok(decide({ ...Q(8), body: '**Lane:** games\nno markers here' }, LATE).state === 'MALFORMED', 'no Default line: MALFORMED (nothing can time out)')
ok(defaultComment('keep the duplicate', LATE) === 'FORGE: no answer by 2026-10-22, took keep the duplicate', 'default note matches the spec wording exactly')

// --- caps ------------------------------------------------------------
const laneQ = (n, lane) => ({ ...Q(n), labels: ['waiting-jon', 'question', `lane:${lane}`] })
const three = [laneQ(11, 'games'), laneQ(12, 'games'), laneQ(13, 'games')]
ok(openQuestions(three, 'games').length === 3, 'openQuestions counts a lane\'s parked questions')
ok(capReached(three, 'games'), 'cap bites at 3 open questions in a lane')
ok(!capReached([laneQ(14, 'games'), laneQ(15, 'games')], 'games'), 'two open questions: still room')
ok(!capReached(three, 'qa'), 'other lanes have their own budget')
ok(openQuestions([{ ...laneQ(16, 'games'), state: 'closed' }], 'games').length === 0, 'closed questions stop counting toward the cap')
ok(openQuestions([{ ...laneQ(17, 'games'), labels: ['question', 'lane:games'] }], 'games').length === 0, 'a question Jon already un-parked is not open parking')

// --- halt + steer + claim ----------------------------------------------
ok(halted([{ number: 21, state: 'open', labels: ['halt'], author: 'jalfern', body: '', comments: [] }]), 'halt on an open issue freezes the factory')
ok(!halted([{ number: 22, state: 'closed', labels: ['halt'], author: 'jalfern', body: '', comments: [] }]), 'a lifted (closed) halt does not freeze')
ok(!halted([{ number: 23, state: 'open', labels: ['question'], author: 'jalfern', body: '', comments: [] }]), 'only the halt label freezes')

const ST = (n, author, labels, created = '2026-10-19T00:00:00Z') => ({ number: n, author, state: 'open', labels, created_at: created, body: '', comments: [] })
ok(steerIssue([ST(31, 'jalfern', ['steer', 'game-queue'])]) === 31, "jalfern's steer is found")
ok(steerIssue([ST(32, 'passing-by', ['steer', 'game-queue'])]) === null, "someone else's steer label is noise (labels are collaborator-only anyway)")
ok(steerIssue([ST(33, 'jalfern', ['steer', 'waiting-jon', 'question'])]) === null, 'a steered QUESTION is a decision, not a work item')
ok(steerIssue([ST(35, 'jalfern', ['steer'], '2026-10-18T00:00:00Z'), ST(34, 'jalfern', ['steer'], '2026-10-19T00:00:00Z')]) === 35, 'two steers: oldest first')
ok(claimOrder([ST(41, 'jalfern', ['building']), ST(42, 'jalfern', ['steer', 'game-queue'])]) === 41, 'claim: a half-built corpse outranks a steer')
ok(claimOrder([ST(43, 'jalfern', ['steer', 'game-queue']), ST(44, 'jalfern', ['next'])]) === 43, 'claim: steer outranks next')
ok(claimOrder([ST(45, 'jalfern', ['next']), ST(46, 'jalfern', ['game-queue'], '2026-10-15T00:00:00Z')]) === 45, 'claim: next outranks the oldest queue item')
ok(claimOrder([ST(47, 'jalfern', ['game-queue'], '2026-10-15T00:00:00Z'), ST(48, 'jalfern', ['game-queue'], '2026-10-16T00:00:00Z')]) === 47, 'claim: oldest queued first')
ok(claimOrder([ST(49, 'jalfern', ['game-queue', 'stalled'])]) === null, 'stalled items never claim themselves')
ok(claimOrder([]) === null, 'empty board: nothing to claim')

// --- idle: the flagship polish stage (#841) -----------------------------
// claimOrder misses -> player feedback bug taken directly (#6178) -> flagship stage ->
// only then STOP. A flagship stage is: first UNOWNED honest-gap of
// SSX, Emberwood, COMET DRIFT HD, Myst, DOUBLE DRAGON, R-TYPE (#2795 extended
// the list with Jon's two commissions) — skipping games QA holds building-qa.
const QA = (n, game, rest) => ({ number: n, title: `QA — ${game}: polish pass`, body: rest })
const README = (g) => read(`../src/games/${FLAGSHIP_DIRS[g]}/README.md`)
const REAL_GAPS = Object.fromEntries(FLAGSHIPS.map((g) => [g, parseGaps(README(g))]))
// #991: a flagship can honestly SHIP OUT of its gap list — #980 + #988 closed
// both open SSX notes, and parseGaps (correctly!) filtered the CLOSED-marked
// corpses down to []. The canary must therefore distinguish a broken parse
// (no section, no markers) from a finished list (CLOSED bullets present), and
// the order/ownership/kick fixtures below must not index [0] of a legal [].
// Synthetic FIX_GAPS carry the flagship-ORDER semantics; REAL_GAPS stay the
// ground truth for parse quality and for "what does the stage name TODAY".
const closedMarks = (md) => (((md.split(/^##\s+Honest gaps/im)[1] || '').split(/^##\s/m)[0]).match(/CLOSED by #\d+/g) || []).length
// #994: today's flagship rotation. SSX, Emberwood and COMET DRIFT HD have all
// honestly shipped out of their gap lists, so the un-skipped stage lands on the
// first flagship with a real open gap (Myst today). Hard-coding the two names
// that were "after" on Oct 24 turned the day HD shipped into red CI — derive it.
const FIRST_OPEN = FLAGSHIPS.find((g) => REAL_GAPS[g].length > 0)
const firstOpenExcluding = (skip) => FLAGSHIPS.find((g) => REAL_GAPS[g].length > 0 && !skip.includes(g))
const FIX_GAPS = {
    'SSX': ['demo SSX gap: the pack contact shadow still reads flat'],
    'Emberwood': ['demo Emberwood gap: townsfolk are rooted to their tiles'],
    'COMET DRIFT HD': ['demo comet gap: phones on the auto-fallback untested'],
    'Myst': ['demo Myst gap: the Spectator is a still panel'],
}
for (const g of FLAGSHIPS) {
    // #963: the floor guards against a broken parse (0 items), not against a
    // flagship running out of TODOs — closing gaps with **CLOSED by #n**
    // markers (#961) legitimately shrinks the list, and the next line still
    // catches empty/junk output. A fixed >= 3 would freeze the READMEs:
    // shipping honest work would be red.
    ok(REAL_GAPS[g].length >= 1 || closedMarks(README(g)) >= 1,
        `${g}: README honest-gaps parses nothing AND shows no CLOSED-by marker (parseGaps broken?)`)
    ok(REAL_GAPS[g].every((s) => s.length > 10), `${g}: parseGaps produced an empty/junk gap`)
}
// #7727: the `REAL_GAPS.Emberwood.length === 0` clause this line used to carry
// pinned the flagship's honest list EMPTY forever — the #991/#1001 trap in the
// inverse direction: the 2026-12-15 scout (#7294) wrote four honest bullets and
// closing the top one in-session left three open, reddening main against work
// the ladder exists to do. The pin's actual intent (#961: shipped work keeps
// its CLOSED marker, filtered not forgotten) is the marker count; open bullets
// are legitimate, and the parse-quality guards below stay on synthetic gaps.
ok(closedMarks(README('Emberwood')) >= 4,
    "Emberwood's CLOSED markers stay visible (filtered, not forgotten) — #961/#994")
ok(!REAL_GAPS.Emberwood.some((s) => /continue is keyboard-only/i.test(s)),
    '#965: Emberwood honest-gaps re-grew the shipped attract CONTINUE affordance — that work is gated, not open')
// #1001: this used to pin the sub-bullet-attachment guard on CometDriftHD's *real*
// open "Sound is … no music / Remainder" bullet. Closing that gap honestly made it
// red — the same #991 trap (a fixture indexing a flagship's always-open gap). The
// parse-quality property belongs on a synthetic open parent, so a flagship shipping
// out of its list can never turn main red.
{
    const sub = parseGaps('## Honest gaps\n- parent gap text that stays open here\n  - a child detail sub-bullet attached below\n')
    ok(sub.length === 1 && sub[0].includes('child detail sub-bullet'),
        'parseGaps joins a sub-bullet into its parent gap (synthetic — no flagship shipping can redden this guard)')
}
// #945: the SSX touch front-flip shipped with #894 and ssxmodelcheck gates it; the
// stale bullet that kept it in the list re-kicked free QA lanes onto closed work.
ok(!REAL_GAPS.SSX.some((s) => s.includes('added FRNT') || s.includes('retires it')),
    'SSX honest-gaps re-grew the shipped #871/#894 touch-flip note — that work is gated, not open')
ok(parseGaps('## Something else\n- no\n') .length === 0, 'parseGaps reads gaps outside the Honest-gaps section')
// #961: "**CLOSED by #<n>**" is shipped work, not a gap — keeping it re-kicked
// free QA lanes onto Emberwood's portrait note after #959/#960 shipped the fix.
ok(parseGaps('## Honest gaps\n- live gap still open here\n- shipped gap — **CLOSED by #959** (it shipped).\n').length === 1,
    '#961: parseGaps drops a CLOSED-marked bullet')
ok(parseGaps('## Honest gaps\n- open one\n- shipped **CLOSED by 959** without a hash\n').length === 2,
    '#961: only a "CLOSED by #<n>" marker closes a gap')
// #3813: the by-less twin `CLOSED (#<n>)` — Pinball's #3789-item-1 note ships with
// it, and it held idle-kick at `KICK PINBALL 0 weak` on a fully-owned shelf:
// a free lane would have filed POLISH against shipped, pinballcheck-pinned work.
ok(parseGaps('## Honest gaps\n- live gap still open here\n- shipped ghost trail — **CLOSED (#3789 item 1):** it shipped.\n').length === 1,
    '#3813: parseGaps drops the by-less CLOSED (#<n>) marker')
ok(parseGaps('## Honest gaps\n- open one\n- shipped **CLOSED (no hash)** names nothing\n').length === 2,
    '#3813: CLOSED ( without a hash must not decline')
// #7870: the SHIPPED twin — `**SHIPPED (#<n>)` — R-Type's evidence bullets ship
// with it, and declining CLOSED (#N but not SHIPPED (#N phantom-kicked idle-kick
// `KICK R-TYPE 0` onto shipped, README-documented work (duplicate report #7872).
ok(parseGaps('## Honest gaps\n- live gap still open here\n- shipped evidence — **SHIPPED (#7730):** it shipped.\n').length === 1,
    '#7870: parseGaps drops a SHIPPED (#<n>) marker')
ok(parseGaps('## Honest gaps\n- open one\n- shipped **SHIPPED (no hash)** names nothing\n').length === 2,
    '#7870: SHIPPED ( without a hash must not decline (#961 law intact)')
// #9961: the inverted word order — ICE CLIMBER's evidence bullets shipped as
// `**The thief's window (#9940, shipped).**`, HASH-THEN-WORD. Every law above
// is CLAIM-WORD-THEN-HASH, so the pair survived parseGaps AND the #9710 sweep
// and idle-kick answered `KICK ICE CLIMBER CO-OP 0 weak` on a spent shelf
// (lane e's never-dry session filed POLISH against completed work). The paren
// anchor-then-word form declines the same way, and claimsClosure — the sweep's
// claim law, shared from lib/idle.mjs — sees either order inside the measured
// 400-char head window.
ok(parseGaps('## Honest gaps\n- live gap still open here\n- shipped evidence — **The window (#9940, shipped).** the mechanic is live.\n').length === 1,
    '#9961: parseGaps drops a (#<n>, shipped) hash-then-word marker')
ok(parseGaps('## Honest gaps\n- open one\n- a bare (#9940) reference names no closure\n- shipped, with no anchor, names nothing\n').length === 3,
    '#9961: (#<n>) without a claim word and a claim without an anchor must not decline (#961 law intact)')
ok(claimsClosure('The window (#9940, shipped): CFG.steal is live and icecheck-pinned.'),
    '#9961: claimsClosure sees the hash-then-word form in the head')
ok(claimsClosure('Closed by the goal compass (#9437) — the Flea motion shipped.'),
    '#9961: the word-then-hash form still flags (#9705 law intact)')
ok(!claimsClosure(`${'x'.repeat(400)} (#9940, shipped) buried past the head window`),
    '#9961: the 400-char head window still protects a buried claim (FP law — the CometDriftHD/BubbleBobble pair)')
// #6989: a named-unit closure — `CLOSED by slice 2`, `CLOSED by rung 46` —
// names the unit that closed it even without a `#hash`. TIDAL RUSH's BAY
// SERIES bullet (every clause struck or CLOSED by slice/rung N) phantom-
// kicked the never-dry stage `0 weak` twice in one afternoon (2026-12-13):
// a free lane following the kick files POLISH against completed work.
ok(parseGaps('## Honest gaps\n- live gap still open here\n- shipped cut — **CLOSED by slice 2 (THE CUT)** — done.\n').length === 1,
    '#6989: parseGaps drops a named-unit CLOSED-by-slice bullet')
ok(parseGaps('## Honest gaps\n- live gap still open here\n- shipped economy — **CLOSED by rung 46 (#6921)** — done.\n').length === 1,
    '#6989: parseGaps drops a named-unit CLOSED-by-rung bullet')
ok(parseGaps('## Honest gaps\n- open one\n- shipped **CLOSED by 959** — a number is not a unit\n').length === 2,
    '#6989: the unit word stays required — CLOSED by <number> names nothing (#961 law intact)')
// #9966: `CLOSED by this PR (#N)` / `FIXED by this PR (#N)` / `SHIPPED by this
// PR (#N)` — the shipped-work marker with the PR named in prose and the hash
// just outside the bold. Emberwood's two scout-round closures (#9929, #9799)
// read `— **CLOSED by this PR** (#9929):` / `— **FIXED by this PR** (#9799):`
// and matched no law, so idle-kick answered `KICK Emberwood 0` and the
// flagship/weakest/scout chain never ran — the phantom-work class (#3672 line)
// in its ninth shape. The hash stays required, same law as #961/#3813/#7870.
ok(parseGaps('## Honest gaps\n- live gap still open here\n- a held-act cue stamped the shop panel — **CLOSED by this PR** (#9929): the gate ships.\n').length === 1,
    '#9966: parseGaps drops a CLOSED by this PR bullet, hash outside the bold')
ok(parseGaps('## Honest gaps\n- live gap still open here\n- a glare family rendered ice blue — **FIXED by this PR** (#9799): the texture ships.\n').length === 1,
    '#9966: parseGaps drops a FIXED by this PR bullet')
ok(parseGaps('## Honest gaps\n- live gap still open here\n- a wash note — **SHIPPED by this PR** (#9745): it shipped.\n').length === 1,
    '#9966: parseGaps drops a SHIPPED by this PR bullet')
ok(parseGaps('## Honest gaps\n- open one\n- shipped **CLOSED by this PR** — no hash names nothing\n').length === 2,
    '#9966: by this PR without a hash must not decline (#961/#3813 law intact)')
// #3672: strikethrough is the repo's dominant closed-gap notation, but nothing
// filtered it — 2026-11-26 idle-kick scored CENTIPEDE 5 with three struck
// bullets (#3620/#3631/#3632) and Pac-Man gap 0 the same shape.
ok(parseGaps('## Honest gaps\n- live gap stays open here\n- ~~no intermission screen~~ #3661: shipped the ladder instead.\n').length === 1,
    '#3672: parseGaps drops a struck-through bullet')
ok(parseGaps('## Honest gaps\n- open gap with a mid-line ~~strike~~ that stays on the ladder\n').length === 1,
    '#3672: only a leading ~~ closes a gap (mid-bullet strikethroughs stay open)')
// #7122: numbered-list gaps (`1. …`) are gaps — MarbleRush's whole honest list
// was numbered, so the dash-only matcher read the board dry while items 2–6
// sat invisible (found by hand 2026-12-13; item 1 shipped as #7116).
ok(parseGaps('## Honest gaps\n1. numbered gap one stays open here\n2. numbered gap two stays open here\n').length === 2,
    '#7122: parseGaps counts numbered-list gap items')
{
    const numbered = parseGaps('## Honest gaps\n1. numbered gap one\n   wrapped continuation under it\n2. shipped one — **CLOSED by #959**\n')
    ok(numbered.length === 1 && numbered[0].includes('wrapped continuation'),
        '#7122: a numbered item keeps the continuation law and still accepts CLOSED-by markers')
}
ok(parseGaps('## Honest gaps\n- dash gap open here\n  1. nested sub-item stays attached\n').length === 1,
    '#7122: an indented numbered item continues its parent (same law as `- ` sub-bullets)')

// **BLOCKED**: fidelity-declined gaps stay in the prose but off the ladder
ok(parseGaps('## Honest gaps\n- live gap one here\n- dumb mirror law — **BLOCKED** until BD2 source is in hand.\n').length === 1,
    'BLOCKED: a fidelity-declined gap must not score for the never-dry ladder')
ok(parseGaps('## Honest gaps\n- a gap merely mentioning that something was blocked in review\n').length === 1,
    'BLOCKED: the bare word must not decline a gap — only the bold marker does')

// **DISCLAIMER** (#2488): documented judgement calls — solver disclaimers,
// decided states, Jon-rule non-features — stay honest prose but off the ladder.
ok(parseGaps('## Honest gaps\n- live gap one here\n- slack rule cannot apply — **DISCLAIMER**, RTA title.\n').length === 1,
    'DISCLAIMER: a documented judgement call must not score for the never-dry ladder')
ok(parseGaps('## Honest gaps\n- a gap that merely disclaims a shortcut in review prose\n').length === 1,
    'DISCLAIMER: the bare word must not decline a gap — only the bold marker does')
{
    // the real READMEs #2488 classified: none may score again, and the
    // stale-closure markers must hold the shipped work down permanently.
    const gapsOf = (d) => parseGaps(read(`../src/games/${d}/README.md`))
    ok(gapsOf('GardenGuard').length === 0,
        '#2488: GardenGuard gaps are disclaimers — nothing on that shelf may score')
    ok(!gapsOf('TenDeep').some((s) => /between-run persistence/i.test(s)),
        '#2488: TenDeep statelessness was DECIDED (#2321) — it must not score')
    ok(!gapsOf('PickRush').some((s) => /second on-screen touchpad/i.test(s)),
        "#2488: no second pad is Jon's rule — a non-feature must not score")
    ok(!gapsOf('TidyBot').some((s) => /wash-cycle hum/i.test(s)),
        '#2488: TidyBot wash hum shipped in #2283 — the CLOSED marker must hold')
    ok(!gapsOf('CometDrift').some((s) => /banking cue/i.test(s)),
        '#2488: CometDrift banking cue shipped in #706 — the CLOSED marker must hold')
    // #2488's BoulderDash pin used to hold the whole list at zero — true when
    // the shelf's only gaps were the transport disclaimers. The scout ladder
    // (#7294) then grew REAL open gaps into that README (Volman/Milo, the
    // dormant first cave, two phone-portrait notes), and pinning emptiness
    // forever is the #991 trap in another shape: a shelf re-growing honest
    // work must never redden main. The intent survives as narrow pins, the
    // pattern TenDeep/PickRush/TidyBot/CometDrift already use: the transport
    // prose stays off the ladder, and the shipped man bullet's marker holds.
    ok(!gapsOf('BoulderDash').some((s) => /transport|ferry|butterfly|cargo/i.test(s)),
        '#2488: BoulderDash transport prose justifies itself clause by clause (strand test) — it must not score')
    ok(!gapsOf('BoulderDash').some((s) => /Boulder Man/i.test(s)),
        '#9449: the shipped Boulder Man bullet must stay declined — the SHIPPED (#9449) marker holds')
    ok(!gapsOf('Dogfight').some((s) => /Circus can be won at hp 1/i.test(s)),
        '#2488: Dogfight hp-1 Circus is documented intent with a Jon-gated knob — it must not score')
}
// The #961 pin narrowed (#991 law): the broad /portrait/i fired on any
// legitimate open gap that names "portrait" as context — the 2026-12-25
// sweep's landscape pad-band bullet (#11214, honest open work) reddened
// every PR it rode. The intent survives on the shipped note's own title
// phrase: re-growing #959/#960's "Portrait full-bleed" as an open gap is
// still declined; a new gap merely mentioning the orientation is not.
ok(!REAL_GAPS.Emberwood.some((s) => /portrait full-bleed/i.test(s)),
    '#961: Emberwood honest-gaps re-grew the shipped #959/#960 portrait-full-bleed note')
const firstGapOwned = (game) => QA(900, game, FIX_GAPS[game][0])
ok(ownsGap([firstGapOwned('SSX')], 'SSX', FIX_GAPS.SSX[0]), 'ownsGap: an issue quoting the gap owns it')
ok(!ownsGap([QA(901, 'Myst', 'totally unrelated text')], 'SSX', FIX_GAPS.SSX[0]), 'ownsGap: another game\'s issue owns nothing here')
ok(!ownsGap([QA(902, 'SSX', 'general polish notes only')], 'SSX', FIX_GAPS.SSX[0]), 'ownsGap: naming the game without the gap does not own it')
ok(flagshipStage({ gapsByGame: FIX_GAPS, qaIssues: [], buildingQa: [] }).game === 'SSX',
    'idle: flagship order must start at SSX (Jon\'s order, #841)')
const stageReal = flagshipStage({ gapsByGame: REAL_GAPS, qaIssues: [], buildingQa: [] })
// #8546: the `REAL_GAPS.SSX.length === 0` conjunct this used to carry pinned
// SSX's honest list EMPTY forever — the #991 trap in its third shape (#7727/
// #1001 precedent): the scout-round h3 fix un-hid round 3's two OPEN bullets
// (#8544 snowflake multipliers, #8543 instructor card), and a flagship
// re-growing honest work must never redden main. Derive the expectation: the
// stage names the first flagship with a real gap, or null when all are owned.
ok(FIRST_OPEN ? stageReal && stageReal.game === FIRST_OPEN : stageReal === null,
    '#991/#8546: the stage names the first flagship with a real gap, or null when every gap is owned (derived: today ' + (FIRST_OPEN || 'every gap owned -> null') + '), no crash')
ok(flagshipStage({ gapsByGame: { 'SSX': ['a', 'b'], 'Emberwood': ['c'] }, qaIssues: [QA(903, 'SSX', 'a')], buildingQa: [] }).gap === 'b',
    'idle: an owned gap is skipped for the next one in the same README')
ok(flagshipStage({ gapsByGame: { 'SSX': ['a', 'b'], 'Emberwood': ['c'] }, qaIssues: [QA(904, 'SSX', 'a'), QA(905, 'SSX', 'b')], buildingQa: [] }).game === 'Emberwood',
    'idle: all of SSX owned -> next flagship, in Jon\'s order')
ok(flagshipStage({ gapsByGame: FIX_GAPS, qaIssues: [], buildingQa: ['ssx', 'emberwood'] }).game === 'COMET DRIFT HD',
    'idle: games QA holds building-qa are never touched (case-insensitive)')
ok(flagshipStage({ gapsByGame: {}, qaIssues: [], buildingQa: FLAGSHIPS }) === null,
    'idle: every flagship held still yields null — a held flagship is not an invitation')
const allOwned = {
    gapsByGame: { 'SSX': ['a'], 'Emberwood': ['b'], 'COMET DRIFT HD': ['c'], 'Myst': ['d'] },
    qaIssues: [QA(906, 'SSX', 'a'), QA(907, 'Emberwood', 'b'), QA(908, 'COMET DRIFT HD', 'c'), QA(909, 'Myst', 'd')],
    buildingQa: [],
}
ok(flagshipStage(allOwned) === null, 'idle: with EVERY gap owned, null — only now is STOP legal')
// #8721: the mechanical `gap:` id channel. An issue can own a gap by id alone
// — title about something else, labels outside feedback/building-qa (#8624
// shape: `waiting-jon` + `lane:games`, body carries `gap: CometDriftHD#0`) —
// and the picker must see it, or it kicks a gap an open issue already owns.
const idIssue = (n, id, labels = ['waiting-jon', 'lane:games']) => ({
    number: n, title: `the crest law needs a ruling`, labels,
    body: `context prose that never quotes the gap's words\n\ngap: ${id}\n`,
})
ok(flagshipStage({ gapsByGame: { 'SSX': ['gap one', 'gap two'], 'Emberwood': [] }, qaIssues: [], buildingQa: [], allIssues: [idIssue(8624, 'SSX#0')] }).gap === 'gap two',
    '#8721: a `gap: SSX#0` id on ANY open issue owns gap 0 — the stage skips to the next unowned gap')
ok(flagshipStage({ gapsByGame: { 'SSX': ['gap one', 'gap two'], 'Emberwood': [] }, qaIssues: [], buildingQa: [], allIssues: [idIssue(8625, 'SSX#1')] }).gap === 'gap one',
    '#8721: the id is positional — `gap: SSX#1` does not own gap 0')
ok(flagshipStage({ gapsByGame: { 'SSX': ['gap one', 'gap two'], 'Emberwood': [] }, qaIssues: [], buildingQa: [], allIssues: [idIssue(8626, 'ssx#0')] }).gap === 'gap two',
    '#8721: dir matching is case-insensitive (the parseGapId law) — `gap: ssx#0` owns SSX gap 0')
ok(flagshipStage({ gapsByGame: { 'SSX': ['gap one', 'gap two'], 'Emberwood': [] }, qaIssues: [], buildingQa: [], allIssues: [idIssue(8627, 'Myst#0')] }).gap === 'gap one',
    "#8721: another game's id owns nothing here")
ok(flagshipStage({ gapsByGame: { 'SSX': [], 'Emberwood': [], 'COMET DRIFT HD': ['c0'] }, qaIssues: [], buildingQa: [], allIssues: [idIssue(8628, 'CometDriftHD#0')] }) === null,
    '#8721 warden replay: the #8624 shelf answers null — FLAGSHIP_DIRS maps the label to its dir, the id owns the only gap, no `KICK COMET DRIFT HD 0`')
ok(claimOrder([]) === null && flagshipStage({ gapsByGame: FIX_GAPS, qaIssues: [], buildingQa: [] }) !== null,
    'idle: an empty board claims nothing yet has forgeable work — the studio must not idle')
ok(claimOrder([ST(51, 'jalfern', ['game-queue'])]) === 51,
    'idle: a queued issue outranks the flagship stage (stage only runs on a claimOrder miss)')

// --- the warden's idle kick (#869, per-slot #1615) ---------------------
// #841's rule never ran: sessions only start on a warden kick, and step 4
// kicked only when TARGET existed. The kick decision is the same pure logic:
// empty queue + an unowned gap => KICK, every gap owned => NONE.
ok(heldGames([QA(910, 'SSX', 'polish notes')]).join() === 'SSX',
    'idle-kick: a building-qa issue names its game held')
ok(heldGames([QA(911, 'BLOB BATTLE', 'polish pass')]).length === 0,
    'idle-kick: a non-flagship QA issue holds nothing')
ok(heldGames([{ title: 'QA — comet drift hd polish', body: '' }]).join() === 'COMET DRIFT HD',
    'idle-kick: the held match is case-insensitive')
ok(heldGames([{ title: 'QA — MYST: polish pass', body: 'SSX and Emberwood quote gap-free in this derivation; COMET DRIFT HD too' }]).join() === 'Myst',
    '#2571: heldGames matches TITLES only — bodies that verbatim-name other flagships must not phantom-hold them')
ok(claimOrder([]) === null && flagshipStage({ gapsByGame: FIX_GAPS, qaIssues: [QA(913, 'BLOB BATTLE', 'polish pass')], buildingQa: [] }).game === 'SSX',
    '#869: empty queue + unowned gap -> KICK; QA noise on non-flagship games changes nothing')

// --- #1615: every free slot gets the never-dry kick, throttled per slot ---
// The #869 kick reached only slot a; Nov 5's pulse sat at builders=0/2
// queue=0 with slot b free. Eligibility is pure: free + loaded + no step-4
// target + past the 30-min throttle; halt freezes it whole.
const NDS = (over = {}) => ({ id: 'a', free: true, loaded: true, target: false, lastKick: null, ...over })
const ids = (r) => r.map((s) => s.id).join(' ')
ok(ids(neverDrySlots({ slots: [NDS(), NDS({ id: 'b' })] })) === 'a b',
    '#1615: two free unloaded-target slots — both are kicked, in slot order')
ok(neverDrySlots({ halted: true, slots: [NDS(), NDS({ id: 'b' })] }).length === 0,
    '#1615: halt freezes the never-dry kick too')
ok(ids(neverDrySlots({ slots: [NDS({ free: false }), NDS({ id: 'b' })] })) === 'b',
    '#1615: a busy slot is skipped; the other free slot still earns its kick (the shared ALIVE flag was the bug)')
ok(ids(neverDrySlots({ slots: [NDS(), NDS({ id: 'b', loaded: false })] })) === 'a',
    '#1615: an unloaded slot (slot b reverted) is never kicked')
ok(ids(neverDrySlots({ slots: [NDS({ target: true }), NDS({ id: 'b' })] })) === 'b',
    '#1615: a slot that got a step-4 target this tick is not also sent at a stage')
ok(ids(neverDrySlots({ slots: [NDS({ lastKick: 1000 }), NDS({ id: 'b', lastKick: 1000 })], now: 2800 })) === 'a b',
    '#1615: exactly 30 min after the last kick — eligible again')
ok(neverDrySlots({ slots: [NDS({ lastKick: 1000 }), NDS({ id: 'b', lastKick: 1000 })], now: 2799 }).length === 0,
    '#1615: 1 s inside the 30-min window — throttled, cannot loop')
ok(ids(neverDrySlots({ slots: [NDS({ lastKick: 2700 }), NDS({ id: 'b' })], now: 2799 })) === 'b',
    '#1615: the throttle is per slot — a recently-kicked slot does not hold the other one down')
ok(neverDrySlots({ slots: [] }).length === 0, '#1615: no slots, no kicks')
const ndh = read('neverdry.mjs')
ok(ndh.includes('neverDrySlots') && ndh.includes('1800') && ndh.includes("'NONE'") && ndh.includes("neverdry-${id}.last"),
    '#1615: neverdry.mjs reads the per-slot throttle files, defaults to 1800 s, and answers NONE on any failure')

// --- the unified queue (#878): a free QA lane takes an unowned flagship gap ---
// Oct 23: the Studio QA stream idled for hours with feedback empty while SSX's
// gaps were unowned — the builder's flagship path (#869) only fires when the
// whole builder is free. qaIdleStage lets the QA lane claim that gap itself.
const IQ = (n, labels, title = '', body = '') => ({ number: n, author: 'jalfern', state: 'open', labels, created_at: '2026-10-19T00:00:00Z', title, body, comments: [] })
ok(qaIdleStage({ issues: [IQ(920, ['game-queue'])], gapsByGame: FIX_GAPS }).game === 'SSX',
    '#878: empty feedback + unowned flagship gap -> the Studio QA lane gets kicked to SSX')
ok(qaIdleStage({ issues: [IQ(921, ['feedback'])], gapsByGame: REAL_GAPS }) === null,
    '#878: real feedback outranks the flagship stage — a claimable feedback item means no flagship kick')
ok(qaIdleStage({ issues: [IQ(922, ['waiting-jon', 'question']), IQ(923, ['needs-approval', 'feedback'])], gapsByGame: FIX_GAPS }).game === 'SSX',
    '#878: a parked question and an un-approved item are NOT claimable feedback — the stage still fires')
const skipBuild = qaIdleStage({ issues: [IQ(924, ['building'], 'GAME — SSX: the deep pass')], gapsByGame: REAL_GAPS })
const wantSkip = firstOpenExcluding(['SSX'])
ok(wantSkip ? skipBuild && skipBuild.game === wantSkip : skipBuild === null,
    '#878: a game the builder is inside (building) is skipped — one lane per game (derived: today ' + (wantSkip || 'every gap owned -> null') + ')')
const skipQa = qaIdleStage({ issues: [IQ(925, ['building-qa'], 'QA — SSX: polish pass')], gapsByGame: REAL_GAPS })
ok(wantSkip ? skipQa && skipQa.game === wantSkip : skipQa === null,
    '#878: a game another QA lane holds (building-qa) is skipped too (derived: today ' + (wantSkip || 'every gap owned -> null') + ')')
const allHeldByQa = FLAGSHIPS.map((g, i) => IQ(930 + i, ['building-qa'], `QA — ${g}: polish`))
ok(qaIdleStage({ issues: allHeldByQa, gapsByGame: REAL_GAPS }) === null,
    '#878: every flagship held -> null — STOP stays legal, the QA lane is not forced at a held game')


// --- B. the wiring says what the protocol promises --------------------
const warden = read('warden.sh')
ok(/HALTED=yes/.test(warden) && warden.includes('LANES=()'), 'warden: halt zeroes the QA lanes')
ok(warden.includes('TARGET=""') && /if \[\[ "\$HALTED" != yes \]\]; then/.test(warden),
    'warden: halt suppresses the builder plan (#1258 moved the ladder into lanes.mjs; halt skips it whole)')
ok(warden.includes('.name == "steer"') && warden.includes('$owner'), 'warden: the steer tier is in TARGET, gated on the owner')
ok(warden.includes('jonq.mjs" sweep') && warden.includes('no sweep, no kicks'), 'warden: the sweep runs each tick, unless halted')
// #7856 — the sweep died mid-loop on the 404 of an already-dropped
// waiting-jon label. Tripwires: the only DELETE-label site is inside the
// tolerant helper, both un-park sites use it, and the helper consults the
// pure predicate.
const jqSrc = read('jonq.mjs')
ok((jqSrc.match(/'DELETE'/g) || []).length === 1 && jqSrc.includes('function dropWaiting'),
    'jonq sweep: the one DELETE-label site lives inside the 404-tolerant dropWaiting helper (#7856)')
ok((jqSrc.match(/dropWaiting\(issue\.number\)/g) || []).length === 2,
    'jonq sweep: both un-park sites (ANSWERED + OVERDUE) go through dropWaiting (#7856)')
ok(jqSrc.includes('isLabelMissing(err)'),
    'jonq sweep: dropWaiting swallows only what the pure predicate calls missing-label (#7856)')
ok(/halted=\$HALTED/.test(warden) && /questions=\$QWAIT/.test(warden), 'warden: the pulse line reports halted + questions')
const sec4b = ((warden.split('---- 4b.')[1] || '').split('---- 5.')[0])
ok(sec4b.includes('neverdry.mjs') && sec4b.includes('idle-kick.mjs') && sec4b.includes('$HALTED'),
    '#869/#1615: step 4b asks neverdry.mjs which slots qualify, then idle-kick.mjs for the stage, and halt still skips it whole')
ok(sec4b.includes('lane_get "$nd_slot" JOB') && /idle-kick:\$nd_slot/.test(sec4b),
    '#1615/#5094: the never-dry kick reaches every builder lane (job read from the lane table) and records the lane it kicked')
ok(sec4b.includes('neverdry-$nd_slot.last'),
    '#1615: each kick stamps its own throttle file — at most one never-dry kick per slot per 30 min')
ok(sec4b.includes('origin/main:scripts/neverdry.mjs') && sec4b.includes('neverdry-run.mjs')
   && sec4b.includes('-s "$NDJS"') && sec4b.includes('-s "$LOG_DIR/lib/idle.mjs"'),
    '#1615: helper + pure lib are materialised from origin/main and only run when non-empty — the main checkout tree lags origin/main on purpose (it parks STATE.md), so $REPO/scripts is NOT the prod path')
ok(sec4b.includes('never-dry: pick the weakest game'),
    '#1615: the pulse note names the assignment — never-dry: pick the weakest game')
ok(sec4b.includes('== KICK*') && sec4b.includes('idle-kick'),
    '#869: the idle kick is gated on the answer — NONE (every gap owned) never starts a session')
const kick = read('idle-kick.mjs')
ok(kick.includes('flagshipStage') && kick.includes("'NONE'") && kick.includes('heldGames'),
    '#869: idle-kick answers from flagshipStage + heldGames only; any failure prints NONE, never a fabricated kick')
ok(kick.includes('qaIdleStage({') && kick.includes("=== 'qa'"),
    '#878: idle-kick.mjs qa mode routes a free QA lane through qaIdleStage')
ok(warden.includes('idle-kick.mjs" qa') && warden.includes('forge-qa-studio') && warden.includes('qa-flagship:studio') && warden.includes('"$ALIVE" == yes'),
    '#878: the warden kicks Studio QA to an unowned flagship gap while the builder is busy and feedback is empty')

const fs = read('forge.sh')
ok(!/ghJson\(\[/.test(read('jonq.mjs')) || /Array\.isArray\(args\[0\]\)/.test(read('jonq.mjs')),
    'jonq.mjs: ghJson never receives a nested array un-normalized (a nested argv reaches gh as one comma-joined URL)')
ok(/title: i\.title/.test(read('jonq.mjs')), 'jonq.mjs: toIssue keeps the title (list printed undefined without it)')
ok(fs.includes('jonq.mjs" halt') && fs.includes('stays asleep'), 'forge.sh: refuses to start while halted')
ok(fs.includes('jonq.mjs" steer') && fs.includes('STEER'), 'forge.sh: names jalfern\'s steer in the prompt')
ok(fs.includes('neverdry-$SLOT') && fs.includes('NEVER-DRY') && fs.includes('-z "$TARGET"'),
    '#1615: forge.sh consumes the fresh never-dry marker (only when no real target) and names the assignment in the prompt')
ok(read('forge-qa.sh').includes('jonq.mjs" halt'), 'forge-qa.sh: refuses to start while halted')
const law = read('../AGENTS.md')
ok(/rule 7|7\. Every ~4 hours/.test(law) && law.includes('jonq.mjs ask') && !law.includes('three questions for Jon'), 'AGENTS.md rule 7: questions are issues now, not STATE lines')
ok(law.includes('jonq.mjs note'), 'AGENTS.md rule 7: never comment bare on a question issue — `jonq.mjs note` stamps the update (#3087)')
ok(law.includes('`halt`') && law.includes('`steer`'), 'AGENTS.md: halt + steer are law')
// #2176: red main clears within 2 h — the rule is law, and the quarantine
// mechanism it names exists and behaves (skip by label, refuse entry w/o issue).
ok(/5a\.\s+\*\*A red main clears within 2 hours \(#2176\)\.\*\*/.test(law) && law.includes('scripts/quarantine.json'),
    'AGENTS.md rule 5a: red main clears within 2 hours (#2176), quarantine file named')
ok(qp.parseQuarantine(JSON.stringify({ checks: [{ label: 'watchcheck', issue: 2178, reason: 'x' }, { label: 'bad' }] })).length === 1
    && qp.invalidQuarantine(JSON.stringify({ checks: [{ label: 'watchcheck', issue: 2178 }, { label: 'bad' }] })).length === 1,
    '#2176 quarantine: valid entries parse; entries with no open issue are flagged, not honoured')
ok(qp.isQuarantined('watchcheck', [{ label: 'watchcheck', issue: 1 }])
    && qp.isQuarantined('watchcheck -- --mutate', [{ label: 'watchcheck', issue: 1 }])
    && !qp.isQuarantined('vipercheck', [{ label: 'watchcheck', issue: 1 }]),
    '#2176 quarantine: matches the alias and its mutant variant, nothing else')
const rc = read('run-checks.mjs')
ok(rc.includes('isQuarantined') && rc.includes('QUARANTINED') && rc.includes('quarantine.json'),
    '#2176 run-checks.mjs consults the quarantine and prints the skip on the record')
const playbook = read('LANES.md')
ok(playbook.includes('Halt first') && playbook.includes('steer') && playbook.includes('jonq.mjs list'), 'LANES.md ladder: halt-first, steer-first, questions are not work items')
ok(!playbook.includes('three questions for Jon') && playbook.includes('jonq.mjs ask'), 'LANES.md step 7: STATE links questions, never carries them')
ok(read('LANES.md').includes('jonq.mjs ask --lane qa'), 'LANES.md step 6: decisions ask decidable')
ok(read('LANES.md').includes('jonq.mjs note'), 'LANES.md: a factual update on a question issue goes through `jonq.mjs note` — never a bare comment (#3087)')
ok(playbook.includes('--recommend') && playbook.includes('Details for the forge'),
    '#8424: LANES.md step 6 carries the readable ask shape — the recommendation flag and the details section')
ok(law.includes('--recommend'), '#8424: AGENTS.md rule 7 ask snippet carries --recommend')
const jqSrc8424 = read('jonq.mjs')
ok(jqSrc8424.includes('readabilityGate') && jqSrc8424.includes('no-read-check'),
    '#8424: jonq.mjs runs the second-model readability gate before filing, skippable only on purpose (--no-read-check)')
ok(read('LANES.md').includes('idle-kick.mjs qa') && read('LANES.md').includes('Unified queue') && read('LANES.md').includes('#878'),
    '#878: LANES.md rung 6 carries the unified-queue flagship borrow (never idle a free lane)')

// --- idle wiring: the playbook + the architecture map (#841) -------------
ok(!playbook.includes('nothing to forge'), 'LANES.md still carries the old idle STOP ("nothing to forge")')
ok(playbook.includes('Never idle the builder') && playbook.includes('#841'),
    'LANES.md rung 6: the flagship-polish idle clause is missing')
for (const g of FLAGSHIPS) ok(playbook.includes(g), `LANES.md idle clause does not name flagship ${g}`)
ok(FLAGSHIPS.join('|') === 'SSX|Emberwood|COMET DRIFT HD|Myst|DOUBLE DRAGON|R-TYPE',
    '#2795: flagship order is Jon\'s — the four originals, then "both flagships starting with double dragon"')
ok(playbook.includes('take it directly') && playbook.indexOf('take it directly') < playbook.indexOf('Never idle the builder'),
    'LANES.md: the direct player-feedback take (#6178) must stay ahead of the flagship stage')
ok(playbook.includes('building-qa') && playbook.includes('then claim it the normal way') && playbook.includes('File that stage as its own'),
    'LANES.md idle clause: must skip QA-held games, file the stage as its own issue, then claim normally')
const map = read('../docs/HARNESS.md')
ok(map.includes('idle.mjs') && map.includes('SSX/Emberwood/COMET DRIFT HD/Myst') && map.includes('taken directly'),
    'docs/HARNESS.md: the architecture map does not describe the idle order (player feedback -> flagship -> STOP)')

console.log(`jonqcheck: ${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log(`  FAIL  ${f}`)
process.exit(fails.length ? 1 : 0)
