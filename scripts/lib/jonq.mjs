// jonq — the questions-for-Jon protocol (#605), pure half.
//
// Jon's decision (2026-10-20): questions live in issues, not STATE.md. A
// question is ONE issue labeled `waiting-jon` + `question` + `lane:<lane>`,
// whose body carries Options A/B, the Default the lane will take, and a
// Deadline (+48 h). No answer by the deadline = the default stands. The QA
// lane already parked on `waiting-jon` and resumed on a reply (LANES.md
// step 6, #180 lesson); this is that loop, lifted to both lanes and given the
// missing half — a question nobody answers must never park a lane forever.
//
// This module is the decision logic ONLY: no gh, no fs, no clock it invents
// (`now` is injected, same discipline as src/pages/floor.js), so
// scripts/jonqcheck.mjs pins every rule offline. The gh calls live in
// scripts/jonq.mjs.
//
// Issue shape this module speaks (the CLI maps GitHub's JSON to it):
//   { number, author, state, labels: ['game-queue', ...], created_at, body,
//     comments: [{ author, body, created_at }] }

export const QUESTION_LABEL = 'question'
export const WAITING_LABEL = 'waiting-jon'
export const STEER_LABEL = 'steer'
export const HALT_LABEL = 'halt'
export const DEFAULT_DEADLINE_HOURS = 48
export const MAX_OPEN_PER_LANE = 3

// Comments the factory writes itself. Anything NOT written by one of these
// is Jon (or Claude for him) speaking, and Jon outranks his own default —
// the answer-wins rule copied from LANES.md's ladder.
//
// #1418: the old prefix list ('FORGE:', 'WARDEN:', 'QA:', 'QA (') missed the
// slot-suffixed shape — `FORGE (a): claimed …`, and worse the comma form
// `FORGE (b), rule-4 …` that forge-claim.sh/status comments actually post —
// so every slot-prefixed bot comment on an open question parsed as Jon's
// reply and false-closed it (#1403 victim). One regex, exhaustive over the
// bot grammar: name + optional slot tag + delimiter. Author equality is NOT
// provenance (gh authenticates as jalfern for the factory too), so this
// content shape is the only defense — keep it the superset of every comment
// the lanes write (claimed/checkpoint/status/yielding/answered notes).
// Delimiters: bare name + `:` (`FORGE:`), or name + slot tag + `:`/`,`
// (`FORGE (a):`, `FORGE (b),` — the exact #1403 shape). A plain space after
// the bare name is NOT a bot delimiter, so Jon prose like "FORGE ahead, …"
// still counts as his answer.
// #6586: the #1418 lesson, widened — a lane's own bookkeeping is never an
// answer in ANY shape it writes. The old class `[a-z0-9-]+` could not match a
// space inside the parens, so `FORGE (lane c) update, …` (the lane's own
// measured-data comment on #6586) false-closed that question ANSWERED at the
// 09:42Z sweep: the tripwire at the close site re-asserts THIS regex, so a
// too-narrow shape defeats the safety net it exists for. Delimiter after the
// parens is no longer required (#1418: "regardless of slot suffix or
// delimiter") — `FORGE (lane c) update` and `FORGE (c)—note` are both robot.
// Over-matching fails SAFE (a real reply misread as robot leaves the question
// AWAITING for the deadline); under-matching fabricates a steer that was
// never given. Human prose ("A — cross-lane", "FORGE ahead, but take B")
// stays an answer: it carries neither the paren-label nor the colon shape.
export const ROBOT_SHAPE = /^(FORGE|QA|WARDEN)( \([a-z0-9 -]+\)|:)/

// #3087: the audit family is robot bookkeeping too, and it bit three times —
// `AUDIT (Claude for Jon): …` closed #3054 as ANSWERED twice and annotated
// #2844, and `TRIAGE (Claude for Jon, 2026-12-13): …` rides on #3968. The
// attribution inside the parens carries capitals ("Claude for Jon"), so the
// class is `[^)]*`, not ROBOT_SHAPE's `[a-z0-9 -]+`; the delimiter rule is
// the same (paren label or colon). Jon's OWN relay shapes stay answers —
// "Jon (chat): …", "**Jon's answer** (relayed by Claude for Jon, …):" —
// they open with the word Jon, never with AUDIT/TRIAGE. Case-sensitive:
// prose like "Audit (scope): …" is not the robot's stamp.
export const AUDIT_SHAPE = /^(AUDIT|TRIAGE)( \([^)]*\)|:)/

export const laneLabel = (lane) => `lane:${lane}`
const has = (issue, label) => (issue.labels || []).includes(label)
const isOpen = (issue) => issue.state === 'open'

export const isQuestion = (issue) => has(issue, QUESTION_LABEL)
export const isWaiting = (issue) => has(issue, WAITING_LABEL)

// ---- body format ------------------------------------------------------
// The markers are machine-parsed; a question without them cannot be swept,
// so `ask` refuses to file one (validateAsk). Layout (parseQuestion's
// counterpart, and the source of truth for the fixtures) — the readable
// shape of #8424 (Jon, 2026-12-17): the question is the first paragraph
// (three sentences at most: what we built, what went wrong, what the player
// would notice), the options are outcomes, the recommendation says which one
// the lane recommends and why, and everything technical (issue links, files,
// measurements) rides under "Details for the forge" at the bottom:
//
//   <the question, prose — first paragraph, ≤3 sentences>
//
//   **Options:**
//   A) <what the player gets, what it costs>
//   B) …
//
//   **Recommendation:** <one sentence: which one, and why>
//   **Default:** <what the lane does if nobody answers>
//   **Deadline:** 2026-10-22T12:00:00.000Z
//   **Lane:** games
//
//   No answer by the deadline = …
//
//   ## Details for the forge
//   <issue links, files, measurements>

export function formatQuestion({ lane, question, options = [], defaultText, recommendText, details, hours = DEFAULT_DEADLINE_HOURS, now = new Date() }) {
    const deadline = new Date(now.getTime() + hours * 3600 * 1000)
    const lines = [
        question.trim(),
        '',
        '**Options:**',
        ...options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`),
        '',
    ]
    if (recommendText && recommendText.trim()) lines.push(`**Recommendation:** ${recommendText.trim()}`, '')
    lines.push(
        `**Default:** ${defaultText.trim()}`,
        `**Deadline:** ${deadline.toISOString()}`,
        `**Lane:** ${lane}`,
        '',
        `No answer by the deadline = the default is taken automatically (warden sweep, scripts/jonq.mjs). Reply here any time — your word beats the default, even late.`,
        '',
    )
    if (details && details.trim()) lines.push('## Details for the forge', '', details.trim(), '')
    return lines.join('\n')
}

export function parseQuestion(body) {
    const text = String(body || '')
    const grab = (marker) => {
        const m = text.match(new RegExp(`^\\*\\*${marker}:\\*\\*\\s*(.+)$`, 'm'))
        return m ? m[1].trim() : null
    }
    const rawDeadline = grab('Deadline')
    const deadline = rawDeadline ? new Date(rawDeadline) : null
    const optBlock = text.match(/\*\*Options:\*\*\s*\n((?:(?:[A-Z]\).*)\n?)+)/)
    return {
        question: text.split(/\n\s*\n/)[0].trim(),
        options: optBlock ? optBlock[1].split('\n').filter((l) => /^[A-Z]\)/.test(l)).map((l) => l.replace(/^[A-Z]\)\s*/, '')) : [],
        recommendation: grab('Recommendation'),
        defaultText: grab('Default'),
        deadline: deadline && !Number.isNaN(deadline.getTime()) ? deadline : null,
        lane: grab('Lane'),
    }
}

// ---- the readable question shape (#8424, Jon 2026-12-17) ----------------
// "you guys are talking in a language that we don't understand honestly —
// you make up terms. I can't answer these questions." A question Jon cannot
// read parks a lane forever (#8248/#8342 stalled the GRIND CITY squad 14+ h
// behind forge words). The shape rules below are the deterministic half of
// the fix; the readability gate (a second model shown only what Jon sees)
// lives in scripts/jonq.mjs, where the gh/model calls live.
//
// Sentence counting is forgiving: a period after a known abbreviation is not
// a sentence end, and terminal punctuation at the end of the text does not
// open a new sentence.
const ABBREV_END = /\b(?:e\.g|i\.e|vs|etc|Mr|Ms|Dr)\.$/i
export function countSentences(text) {
    const s = String(text || '').trim()
    if (!s) return 0
    let count = 1
    const re = /[.!?]+(?=\s|$)/g
    let m
    while ((m = re.exec(s))) {
        const before = s.slice(0, m.index + m[0].length)
        if (ABBREV_END.test(before)) continue // "e.g." style — not a break
        const after = s.slice(m.index + m[0].length).trimStart()
        if (!after) continue // end of the text
        count++
    }
    return count
}

export const firstParagraph = (text) => String(text || '').split(/\n\s*\n/)[0].trim()

// Rule 1 — the title is the decision in plain words, as a player or owner
// would say it. No issue numbers, no internal names (law, slice, seat, gate,
// verb, shelf, bar, strictness, run names), no file names. Returns what the
// title carries that it should not, so the error can name it.
export function titleInternalHits(title) {
    const t = String(title || '')
    const hits = []
    if (/#\d+/.test(t)) hits.push('an issue number')
    if (/[\w./-]+\.(?:mjs|jsx|js|json|md|sh|yml)\b/i.test(t)) hits.push('a file name')
    const term = t.match(/\b(?:law|slice|seat|gate|verb|shelf|bar|strictness)\b/i)
    if (term) hits.push(`the forge word "${term[0]}"`)
    if (/\brun \d+\b|\b\d{5,}\b/.test(t)) hits.push('a run name or number')
    return hits
}

// Rule 4 — issue links, files and big measurements (run ids, ms values) are
// forge content: they belong under "Details for the forge", never in the
// question prose or the options Jon has to read to answer.
export function techShapeHits(text) {
    const t = String(text || '')
    const hits = []
    if (/#\d+/.test(t)) hits.push('an issue link (#…)')
    if (/[\w./-]+\.(?:mjs|jsx|js|json|md|sh|yml)\b/i.test(t)) hits.push('a file name')
    if (/\b\d{5,}\b/.test(t)) hits.push('a long measurement number')
    return hits
}

// `ask` refuses anything the sweep could not resolve on its own — and, since
// #8424, anything Jon could not read.
export function validateAsk({ lane, title, question, options = [], defaultText, recommendText }) {
    const errors = []
    if (!lane) errors.push('a question needs a lane (--lane games|qa|demos|platform)')
    if (!title || !title.trim()) errors.push('a question needs a title (--title): the decision in plain words, as a player or owner would say it (#8424)')
    if (!question || !question.trim()) errors.push('a question needs the question text')
    if (options.length < 2) errors.push('a question needs Options A/B — a question with one option is an order, not a decision')
    if (!defaultText || !defaultText.trim()) errors.push('a question needs a Default: what the lane does if nobody answers')
    // #8424 rule 1: the title carries no issue numbers, file names, run names
    // or forge words — those live under "Details for the forge".
    for (const hit of titleInternalHits(title)) {
        errors.push(`the title carries ${hit} — the title is the decision in plain words (#8424); issue numbers, file names and forge words (law, slice, seat, gate, verb, shelf, bar, strictness, run names) belong in the body's Details section`)
    }
    // #8424 rule 2: the first paragraph is three sentences at most — what we
    // built, what went wrong, what the player would notice.
    const intro = countSentences(question)
    if (intro > 3) {
        errors.push(`the question is the first paragraph and it is at most three sentences (#8424): what we built, what went wrong, what the player would notice — this one has ${intro}; move the rest under --details`)
    }
    // #8424 rule 3: options are outcomes, one line each — what the player
    // gets and what it costs — and the lane recommends one, in one sentence.
    for (const o of options) {
        if (/\n/.test(String(o))) errors.push('each option is one line (#8424): what the player gets and what it costs')
    }
    if (!recommendText || !recommendText.trim()) {
        errors.push('a question needs a recommendation (--recommend "…"): which option the lane recommends and why, in one sentence (#8424)')
    } else if (countSentences(recommendText) > 1) {
        errors.push('the recommendation is one sentence (#8424): which option the lane recommends and why')
    }
    // #8424 rule 4: technical content lives under --details, not in what Jon reads.
    const tech = [...techShapeHits(question), ...options.flatMap((o) => techShapeHits(o))]
    if (tech.length) {
        errors.push(`issue links, file names and big measurements belong under the "Details for the forge" section (--details), not in the question or the options (#8424): found ${[...new Set(tech)].join(', ')}`)
    }
    // #1571: a dry queue is not a question — the never-dry rung decides.
    if (DRY_QUEUE_SHAPE.test(String(question || ''))) {
        errors.push('a dry queue is not a question for Jon (#1571): run the never-dry rung — pick the weakest game on the shelf and ship one gameplay fix (LANES.md rung 6); ask only for a NEW FLAGSHIP TITLE when the whole shelf is gap-free')
    }
    // #2176 clause 2: a harness-only fix (thresholds, calibration, timing —
    // no game-behaviour change) is taken without asking Jon, so it must not
    // reach him as a question either. The lane makes the call and ships.
    if (HARNESS_ONLY_SHAPE.test(`${title || ''}\n${question || ''}`)) {
        errors.push('a harness-only call is not a question for Jon (#2176): thresholds, calibration and timing fixes are taken without asking — make the change, prove it on CI, ship it')
    }
    return errors
}

// ---- per-question state -----------------------------------------------
// #3087: an answer is neither lane bookkeeping (ROBOT_SHAPE) nor an
// AUDIT/TRIAGE note (AUDIT_SHAPE). Both gates live here so the sweep's
// close-site tripwire re-asserts the same union.
//
// #3087 fix 1: `ledgeredIds` (optional Set of comment ids the factory
// recorded when it posted them) hides the factory's OWN comments from
// answer detection even if their prefix regresses. It applies to answer
// detection ONLY — isDefaultNote / the malformed / unlabeled bookkeeping
// checks must still SEE those comments, so decide() never strips wholesale.
export const isAnswer = (comment, ledgeredIds = null) => {
    if (ledgeredIds && ledgeredIds.has(String(comment.id))) return false
    const body = String(comment.body || '').trim()
    return !ROBOT_SHAPE.test(body) && !AUDIT_SHAPE.test(body)
}
export const isDefaultNote = (comment) => String(comment.body || '').trim().startsWith('FORGE: no answer')
export const isOverdue = (deadline, now) => !!deadline && now.getTime() > deadline.getTime()

// #7856 — the sweep un-parks by DELETE-ing `waiting-jon`; a relayed answer
// drops the label at the source, so the DELETE answers 404 "Label does not
// exist" and the old code died mid-sweep on it. Only that one shape is
// swallowable (the label is already in the desired state); auth/network/any
// other failure still throws — the tick dies loudly, never silently. Pure
// so jonqcheck can pin it: the gh error carries the body in stdout/stderr.
export const isLabelMissing = (err) => {
    const out = `${err?.stdout ?? ''}${err?.stderr ?? ''}`
    return /Label does not exist/.test(out)
}

// ---- ledger provenance (#3087 fix 1) -----------------------------------
// The CLI records the comment ids IT posts (sweep notes, default notes,
// annotations, `note` stamps): honest provenance for the factory's own
// writes, independent of prefix shape. Pure half — the ledger file IO
// lives in scripts/jonq.mjs.
export const ledgerIdSet = (rows) => new Set((rows || []).map((r) => String(r.id)))

// The stamped comment `jonq.mjs note` posts: a lane's factual update on a
// question issue, in the #1418 robot grammar so the sweep can never read it
// as Jon's reply. Bare comments on question issues are the #3079/#3054
// class — this is the safe channel that replaces shape-guessing them.
export const noteStamp = (lane, text) => `FORGE (${lane}): ${String(text).trim()}`

export const defaultComment = (defaultText, now = new Date()) =>
    `FORGE: no answer by ${now.toISOString().slice(0, 10)}, took ${defaultText}`

// AWAITING  — parked on Jon, still inside the deadline
// OVERDUE   — no reply, past deadline; sweep will take the default this tick
// ANSWERED  — Jon (or Claude) spoke; his word beats the default, even late
// DEFAULTED — the default was taken; the question is a record, not a block
// MALFORMED — no **Default:** line to fall back on; a lane must fix or close it
export function decide(issue, now = new Date(), ledgeredIds = null) {
    const { defaultText, deadline } = parseQuestion(issue.body)
    const comments = issue.comments || []
    const answered = comments.some((c) => isAnswer(c, ledgeredIds))
    const defaulted = comments.some(isDefaultNote)
    const state = answered ? 'ANSWERED'
        : defaulted ? 'DEFAULTED'
            : defaultText == null ? 'MALFORMED'
                : isOverdue(deadline, now) ? 'OVERDUE'
                    : 'AWAITING'
    return { state, defaultText, deadline }
}

// ---- lane caps --------------------------------------------------------
export function openQuestions(issues, lane = null) {
    return issues.filter((i) => isOpen(i) && isQuestion(i) && isWaiting(i)
        && (lane == null || lane === 'all' || has(i, laneLabel(lane))))
}
export const capReached = (issues, lane, cap = MAX_OPEN_PER_LANE) => openQuestions(issues, lane).length >= cap

// ---- steer + halt -----------------------------------------------------
// `halt` stops the factory: any OPEN issue carrying it (the label is
// collaborator-only, so carrying it means Jon put it there).
export const halted = (issues) => issues.some((i) => isOpen(i) && has(i, HALT_LABEL))

// `steer` = Jon's "do this next", honoured at the next cycle boundary:
// behind a half-built `building` item (LANES.md step 1b never abandons a
// corpse mid-edit), ahead of `next`. Only jalfern's steer counts, and a
// question is never a work item.
export function steerIssue(issues, owner = 'jalfern') {
    return issues
        .filter((i) => isOpen(i) && has(i, STEER_LABEL) && i.author === owner
            && !isWaiting(i) && !has(i, 'stalled') && !has(i, QUESTION_LABEL))
        .sort((a, b) => a.created_at < b.created_at ? -1 : 1)[0]?.number ?? null
}

// The builder's claim order, in one place so warden.sh and LANES.md agree:
// resume the corpse > Jon's steer > next > oldest game-queue.
export function claimOrder(issues, owner = 'jalfern') {
    const ok = issues.filter((i) => isOpen(i) && !has(i, 'stalled') && !isWaiting(i))
    const byOldest = (list) => list.sort((a, b) => a.created_at < b.created_at ? -1 : 1)[0]?.number ?? null
    return byOldest(ok.filter((i) => has(i, 'building')))
        ?? steerIssue(ok, owner)
        ?? byOldest(ok.filter((i) => has(i, 'next')))
        ?? byOldest(ok.filter((i) => has(i, 'game-queue')))
        ?? null
}

// ---- the never-dry rule (#1571) ----------------------------------------
// Jon's standing rule: the lanes never run dry, so "the queue is empty,
// what should we build next?" is NOT a decision for Jon — the never-dry
// rung of LANES.md (rung 6) decides it (pick the weakest game on the shelf,
// ship one gameplay fix). `ask` refuses that shape. The one dry-queue
// question that IS allowed: "which new flagship title?" — capped at one
// per lane per week (titleAskBlocked), because that genuinely only Jon can
// answer and repetition would be noise.
export const DRY_QUEUE_SHAPE = /\b(queue|board|ladder)\b[\s\S]{0,48}\b(empty|dry|nothing)\b|\bwhat(?:'s next| next)\b|what should (?:we|i) (?:build|do|work on) next|nothing left to (?:build|do)/i

// A new-title ask — the only dry-queue question a lane may file.
export const TITLE_ASK_SHAPE = /\bnew (?:flagship )?title\b|\bnext flagship\b|\bnew game (?:title|for the arcade)\b|which new (?:game|title)/i

// #2176 clause 2: harness-only decisions — thresholds, calibration, flaky
// timing, quarantine, retries — belong to the lane, not to Jon. `ask`
// refuses this shape so the 2-hour red-main rule is never parked 48 h
// behind a question (#2168 waited two days for exactly this kind of call).
export const HARNESS_ONLY_SHAPE = /\b(threshold|calibrat\w*|flak\w+|advisory|quarantin\w*|retry|rerun|time-?out budget|test[- ]only)\b/i
export const TITLE_ASK_DAYS = 7

export function titleAskBlocked(issues, lane, now = new Date()) {
    return issues.some((i) => isQuestion(i)
        && (lane == null || lane === 'all' || has(i, laneLabel(lane)))
        && TITLE_ASK_SHAPE.test(`${i.title || ''}\n${i.body || ''}`)
        && (now.getTime() - Date.parse(i.created_at)) / 86400000 < TITLE_ASK_DAYS)
}

// Jon's #1571 addendum: a `**Default:**` line is jonq's question marker —
// any open issue carrying one without the `question` label is a question
// that bypassed scripts/jonq.mjs (#1544/#1557 shipped Default: lines with
// no label, so the sweep never saw them and the digest never showed Jon).
// Flag shape is FORGE-prefixed on purpose: ROBOT_SHAPE keeps the flag out
// of answer detection if the issue later gains the label.
export const UNLABELED_FLAG = 'FORGE: unlabeled question?'
export const hasDefaultLine = (body) => /^\s*\*\*Default:\*\*\s*\S/m.test(String(body || ''))
export function unlabeledQuestions(issues) {
    return issues.filter((i) => isOpen(i) && !i.pull_request
        && !has(i, QUESTION_LABEL) && !has(i, 'needs-approval')
        && hasDefaultLine(i.body)
        && !(i.comments || []).some((c) => String(c.body || '').trim().startsWith(UNLABELED_FLAG)))
}
