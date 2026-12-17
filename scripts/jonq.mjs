#!/usr/bin/env node
// jonq — the questions-for-Jon protocol, IO half (#605).
//
// Jon's decision (2026-10-20): questions live in issues, never in STATE.md,
// and a lane never waits on one. The rules themselves are pure and pinned in
// scripts/lib/jonq.mjs + scripts/jonqcheck.mjs; this file only speaks gh.
//
//   node scripts/jonq.mjs ask   --lane games --title "SSX rider 5 body?" \
//                           --question "…prose, ≤3 sentences…" \
//                           --option "keep the duplicate" \
//                           --option "fetch a sixth CC0 body" \
//                           --recommend "keep it — a sixth body costs art days" \
//                           --default "keep the duplicate" [--details "…"] \
//                           [--hours 48] [--dry] [--no-read-check]
//                           #   the readable shape of #8424 (Jon, 2026-12-17):
//                           #   title = the decision in plain words; question =
//                           #   the first paragraph (≤3 sentences); options =
//                           #   outcomes; --recommend = which one + why, one
//                           #   sentence; technical content rides --details and
//                           #   renders under "Details for the forge". Before
//                           #   filing, a second model (Inkling by default, the
//                           #   handbook's second point of view) is shown ONLY
//                           #   the title + first paragraph + options and must
//                           #   be able to say what is being decided and name
//                           #   the options — if it cannot, the ask is refused.
//                           #   A dead/unconfigured model server warns and
//                           #   never blocks (the shape rules are deterministic);
//                           #   --no-read-check skips the gate deliberately.
//   node scripts/jonq.mjs note <n> [--lane <lane>] --text "…"   # a lane's
//                           #   factual update on #<n>, stamped FORGE (#3087)
//                           #   — never comment bare on a question issue
//   node scripts/jonq.mjs sweep [--lane games] [--dry]   # warden runs it every tick
//   node scripts/jonq.mjs list  [--lane games] [--json]  # lanes read this at the claim step
//   node scripts/jonq.mjs halt                            # yes|no  — does a `halt` stop the factory?
//   node scripts/jonq.mjs steer                           # #<n>   — jalfern's steer, if any
//   node scripts/jonq.mjs digest                          # questions-digest email body
//                                                       #   (open questions + the #1201
//                                                       #    runway line, stdout)
//
// `ask` refuses (exit 2) when the decision is not decidable — fewer than two
// options, no default, or the lane already carries 3 open questions: ask
// rarely is a cap, not an aspiration. Since #8424 it also refuses what Jon
// cannot READ — forge words in the title, an intro over three sentences,
// technical detail outside --details, no one-sentence recommendation — and
// runs the readability gate below before filing.

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { homedir } from 'node:os'
import {
    DEFAULT_DEADLINE_HOURS, MAX_OPEN_PER_LANE, WAITING_LABEL, QUESTION_LABEL,
    claimOrder, decide, defaultComment, formatQuestion, firstParagraph, halted,
    isAnswer, isLabelMissing,
    laneLabel, openQuestions, steerIssue, validateAsk,
    TITLE_ASK_SHAPE, TITLE_ASK_DAYS, titleAskBlocked,
    hasDefaultLine, unlabeledQuestions, UNLABELED_FLAG,
    ledgerIdSet, noteStamp,
} from './lib/jonq.mjs'
import { computeRunway, digestText } from './lib/runway.mjs'
import { churnLine, liveLine, sleepLine } from './sleepwatch.mjs'

const REPO = process.env.JONQ_REPO || 'jalfern/retrogames'
const OWNER = process.env.JONQ_OWNER || 'jalfern'

function gh(args, { input } = {}) {
    return execFileSync('gh', ['api', ...args], { encoding: 'utf8', input: input ?? null, stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}
// ghJson takes either spread flags or ONE array (call sites do both); the
// nested-array form once reached execFileSync as a single comma-joined
// argument (invalid URL) — normalize here so both spellings work.
const ghJson = (...args) => JSON.parse(gh(Array.isArray(args[0]) ? args[0] : args))

// #3087 fix 1 — ledger provenance: the ids of the comments jonq itself
// posts (sweep notes, default notes, malformed/unlabeled annotations, `note`
// stamps), recorded here and hidden from answer detection (isAnswer/decide)
// on every run. Honest provenance for the factory's own writes; the prefix
// grammar stays the first belt, the ledger the second. /tmp/forge is the
// lane-standard path (asleep.json, STATE parks); JONQ_LEDGER overrides for
// the harness and other machines. A missing/unreadable file is an empty
// ledger, never an error — the ledger is a belt, not the braces.
const LEDGER_PATH = process.env.JONQ_LEDGER || '/tmp/forge/jonq-posted.json'
const LEDGER_CAP = 1000
function loadLedger() {
    try {
        const rows = JSON.parse(readFileSync(LEDGER_PATH, 'utf8'))
        return Array.isArray(rows) ? rows : []
    } catch { return [] }
}
let ledger = loadLedger()
const ledgerIds = () => ledgerIdSet(ledger)
function recordLedger(id, issue, kind) {
    if (id == null) return
    ledger.push({ id: String(id), issue, kind, at: new Date().toISOString() })
    if (ledger.length > LEDGER_CAP) ledger = ledger.slice(-LEDGER_CAP)
    try {
        mkdirSync(dirname(LEDGER_PATH), { recursive: true })
        writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 1))
    } catch { /* a dead ledger must never take the sweep down with it */ }
}

const toIssue = (i) => ({
    number: i.number,
    title: i.title,
    author: i.user?.login ?? i.user ?? '',
    state: i.state,
    labels: (i.labels || []).map((l) => (typeof l === 'string' ? l : l.name)),
    created_at: i.created_at,
    body: i.body || '',
})

const openIssues = (labels) =>
    ghJson(`repos/${REPO}/issues?state=open${labels ? `&labels=${labels}` : ''}&per_page=100`)
        .filter((i) => !i.pull_request)
// id rides along so answer detection can be ledger-aware (#3087): the
// ledger hides the factory's OWN comments from isAnswer/decide, never from
// the bookkeeping checks (isDefaultNote, malformed/unlabeled dedupe) that
// exist to SEE factory comments.
const commentsOf = (n) => ghJson(`repos/${REPO}/issues/${n}/comments?per_page=100`)
    .map((c) => ({ id: c.id, author: c.user.login, body: c.body || '', created_at: c.created_at }))

function ensureLabel(name, color = '8C9556') {
    try { gh([`repos/${REPO}/labels/${name}`]) } catch {
        gh(['repos/' + REPO + '/labels', '-f', `name=${name}`, '-f', `color=${color}`, '-f', `description=${name} (jonq #605)`])
    }
}

// #7856 — un-park is DELETE waiting-jon; a relayed answer drops the label at
// the source, and the raw DELETE used to kill the whole sweep on that 404
// (2026-12-15 14:27 tick, #7836 ANSWERED path). Swallow only "Label does not
// exist" — the label is already in the desired state — and log it; any other
// gh failure still throws, so a dead tick stays visible.
function dropWaiting(n) {
    try { gh(['-X', 'DELETE', `repos/${REPO}/issues/${n}/labels/${WAITING_LABEL}`]) }
    catch (err) {
        if (isLabelMissing(err)) {
            console.log(`#${n} — waiting-jon already gone (dropped at the source); nothing to un-park`)
            return
        }
        throw err
    }
}

function parseArgs(argv) {
    const opts = { options: [] }
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i]
        if (a === '--dry' || a === '--json' || a === '--no-read-check') opts[a.slice(2)] = true
        else if (a === '--option') opts.options.push(argv[++i])
        else if (a.startsWith('--')) opts[a.slice(2)] = argv[++i]
        else (opts._ ||= []).push(a) // positional: `note <n> [text…]`
    }
    return opts
}

// ---- #8424 rule 5: the readability gate ---------------------------------
// A second model, shown ONLY what Jon sees — the title, the first paragraph
// and the options, never the Details section or the sweep markers — must be
// able to say what is being decided and name the options. If it cannot, the
// ask is refused and the lane rewrites. The model is Inkling by default: the
// handbook keeps it as the second point of view, and it is a different model
// family from the Qwen4 lanes that file asks. Config comes from the same
// opencode config the lanes themselves run on (no secret in this repo);
// JONQ_READ_URL / JONQ_READ_KEY / JONQ_READ_MODEL override.
//
// Fail-open BY DESIGN: a dead or unconfigured model server warns loudly and
// the ask files anyway — the shape rules in validateAsk are deterministic and
// never skip, so a server outage must not park every lane behind questions.
// --no-read-check skips the gate deliberately.
const READ_MODEL_DEFAULT = 'Inkling-2-Mini-oQ4e-mtp'

function readGateConfig() {
    const url = process.env.JONQ_READ_URL
    if (url) return { url: url.replace(/\/$/, ''), key: process.env.JONQ_READ_KEY || '', model: process.env.JONQ_READ_MODEL || READ_MODEL_DEFAULT }
    try {
        const cfg = JSON.parse(readFileSync(`${homedir()}/.config/opencode/opencode.json`, 'utf8'))
        const o = cfg?.provider?.omlx?.options
        if (o?.baseURL) {
            return {
                url: o.baseURL.replace(/\/$/, ''),
                key: process.env.JONQ_READ_KEY || o.apiKey || '',
                model: process.env.JONQ_READ_MODEL || READ_MODEL_DEFAULT,
            }
        }
    } catch { /* no config on this box: the gate skips with a warning */ }
    return null
}

async function readabilityGate(title, intro, options) {
    const cfg = readGateConfig()
    if (!cfg) return { pass: true, skipped: 'no oMLX config on this box' }
    const prompt = [
        'You are a player of a retro game arcade, reading one question its builder wants to ask the owner. You have seen none of the work behind it.',
        '',
        `TITLE: ${title}`,
        '',
        `FIRST PARAGRAPH: ${intro}`,
        '',
        'OPTIONS:',
        ...options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`),
        '',
        'Answer in exactly this form:',
        'DECISION: <one sentence, your own words, saying what is being decided>',
        'OPTIONS: <the options you can name, one per line>',
        'If anything was unclear or used words you did not understand, add:',
        'UNCLEAR: <what confused you>',
        'If you cannot tell what is being decided from the title and first paragraph alone, write DECISION: CANNOT TELL and explain why in one line.',
    ].join('\n')
    try {
        const res = await fetch(`${cfg.url}/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}` },
            // 2000, not 400: the gate model is a reasoning model — it spends a
        // few hundred tokens on reasoning_content before the answer, and a
        // 400-token budget comes back empty with finish_reason "length"
        // (observed 2026-12-17: 398 reasoning tokens, no content).
        body: JSON.stringify({ model: cfg.model, max_tokens: 2000, messages: [{ role: 'user', content: prompt }] }),
            signal: AbortSignal.timeout(60000),
        })
        if (!res.ok) return { pass: true, skipped: `model server answered HTTP ${res.status}` }
        const data = await res.json()
        const reply = String(data?.choices?.[0]?.message?.content || '').trim()
        const dec = reply.match(/DECISION:\s*(.+)/i)
        if (!dec) return { pass: true, skipped: 'the gate reply was not in the required shape' }
        if (/CANNOT TELL/i.test(dec[1])) return { pass: false, reason: `a stranger could not tell what is being decided — ${reply.slice(0, 300)}` }
        if (/UNCLEAR:/i.test(reply)) return { pass: false, reason: `the gate found it unclear — ${reply.slice(0, 300)}` }
        if (!/OPTIONS:/i.test(reply)) return { pass: false, reason: `the gate could not name the options — ${reply.slice(0, 300)}` }
        return { pass: true }
    } catch (err) {
        return { pass: true, skipped: `the gate could not run (${err?.message || err})` }
    }
}

async function cmdAsk(opts, now) {
    if (opts.file) opts.question = readFileSync(opts.file, 'utf8')
    const errors = validateAsk({ lane: opts.lane, title: opts.title, question: opts.question, options: opts.options, defaultText: opts.default, recommendText: opts.recommend })
    if (errors.length) {
        for (const e of errors) console.error(`jonq ask refused: ${e}`)
        process.exit(2)
    }
    // #8424 rule 5 — the readability gate runs even on --dry (it is part of
    // "would file"), unless --no-read-check skips it deliberately.
    if (!opts['no-read-check']) {
        const gate = await readabilityGate(opts.title, firstParagraph(opts.question), opts.options)
        if (gate.skipped) console.error(`jonq: readability gate skipped — ${gate.skipped} (the shape rules still applied)`)
        else if (!gate.pass) {
            console.error(`jonq ask refused: the readability gate could not read this question — ${gate.reason}`)
            console.error('rewrite it: the title is the decision in plain words; the first paragraph is at most three sentences — what we built, what went wrong, what the player would notice.')
            process.exit(2)
        }
    }
    const lane = opts.lane
    ensureLabel(WAITING_LABEL, 'ededed'); ensureLabel(QUESTION_LABEL, 'ededed'); ensureLabel(laneLabel(lane), 'c5def5')
    const queue = openIssues(QUESTION_LABEL).map(toIssue)
    if (openQuestions(queue, lane).length >= (Number(opts.cap) || MAX_OPEN_PER_LANE)) {
        console.error(`jonq ask refused: lane ${lane} already carries ${MAX_OPEN_PER_LANE} open questions — ask rarely (list them: jonq.mjs list --lane ${lane})`)
        process.exit(2)
    }
    // #1571: "which new flagship title?" is the only dry-queue ask, and one
    // per lane per week. Check recent question issues (open AND closed) so a
    // defaulted record still counts against the cap.
    if (TITLE_ASK_SHAPE.test(`${opts.title || ''}\n${opts.question}`)) {
        const recent = ghJson(['repos/' + REPO + '/issues?state=all&labels=' + QUESTION_LABEL + '&per_page=100'])
            .filter((i) => !i.pull_request).map(toIssue)
        if (titleAskBlocked(recent, lane, now)) {
            console.error(`jonq ask refused: a new-flagship-title question is already on the record this week for lane ${lane} — one per ${TITLE_ASK_DAYS} days (#1571)`)
            process.exit(2)
        }
    }
    const body = formatQuestion({
        lane,
        question: opts.question,
        options: opts.options,
        recommendText: opts.recommend,
        details: opts.details,
        defaultText: opts.default,
        hours: Number(opts.hours) || DEFAULT_DEADLINE_HOURS,
        now,
    })
    if (opts.dry) { console.log(`DRY would file:\n--- ${opts.title}\n${body}---`); return }
    const created = ghJson(['repos/' + REPO + '/issues', '-f', `title=${opts.title}`, '-f', `body=${body}`,
        '-f', `labels[]=${WAITING_LABEL}`, '-f', `labels[]=${QUESTION_LABEL}`, '-f', `labels[]=${laneLabel(lane)}`])
    console.log(`#${created.number} ${created.html_url}`)
}

function cmdSweep(opts, now) {
    let actions = 0
    // #891: a resolved question CLOSES — it does not just un-park and sit in
    // the open list forever. Query every open `question` (not only the
    // waiting-jon ones) so a question whose default was already taken by an
    // earlier sweep — and whose waiting-jon label was dropped — still gets
    // closed here instead of lingering as a DEFAULTED record.
    const closeQuestion = (n, note, kind = 'sweep-note') => {
        if (opts.dry) { console.log(`DRY #${n} — would close: ${note}`); return }
        const created = ghJson(['repos/' + REPO + `/issues/${n}/comments`, '-f', `body=${note}`])
        recordLedger(created.id, n, kind) // #3087: our own note is never an answer, ledgered or not
        gh(['-X', 'PATCH', `repos/${REPO}/issues/${n}`, '-f', 'state=closed', '-f', 'state_reason=completed'])
    }
    for (const raw of openIssues(QUESTION_LABEL)) {
        const issue = { ...toIssue(raw), comments: commentsOf(raw.number) }
        const { state, defaultText } = decide(issue, now, ledgerIds())
        if (opts.lane && opts.lane !== 'all' && !issue.labels.includes(laneLabel(opts.lane))) continue
        if (state === 'ANSWERED') {
            // Jon's word beats the default — the question is resolved, close it.
            // #1418 sweep-hardening: author equality is NOT provenance (gh is
            // authenticated as jalfern for the factory too), so the only proof
            // Jon spoke is a comment whose CONTENT is not factory bookkeeping.
            // decide() gates on that via isAnswer/ROBOT_SHAPE; re-assert at the
            // close site so this cannot regress silently.
            if (!issue.comments.some((c) => isAnswer(c, ledgerIds()))) {
                console.log(`#${issue.number} ANSWERED with no human-shaped comment — skipped (#1418 tripwire)`)
                continue
            }
            if (opts.dry) { console.log(`DRY #${issue.number} answered — un-park + close`); actions++; continue }
            dropWaiting(issue.number)
            closeQuestion(issue.number, "FORGE: answered — closing the question; Jon's reply above is the record.")
            console.log(`#${issue.number} ANSWERED — un-parked + closed`)
            actions++
        } else if (state === 'OVERDUE') {
            const note = defaultComment(defaultText, now)
            if (opts.dry) { console.log(`DRY #${issue.number} overdue — ${note} + close`); actions++; continue }
            dropWaiting(issue.number)
            closeQuestion(issue.number, `${note} — closing the question.`, 'default-note')
            console.log(`#${issue.number} DEFAULTED — ${note} + closed`)
            actions++
        } else if (state === 'DEFAULTED') {
            // default already recorded by a pre-#891 sweep but the issue was
            // left open — close the record now.
            closeQuestion(issue.number, 'FORGE: default already taken — closing the question.')
            console.log(`#${issue.number} DEFAULTED (already recorded) — closed`)
            actions++
        } else if (state === 'MALFORMED' && !issue.comments.some((c) => c.body.trim().startsWith('FORGE: malformed'))) {
            const note = 'FORGE: malformed question — no **Default:** line, so this can never time out into a decision. Edit the body (see scripts/lib/jonq.mjs) or close it.'
            if (opts.dry) { console.log(`DRY #${issue.number} malformed — annotate`); actions++; continue }
            const created = ghJson(['repos/' + REPO + `/issues/${issue.number}/comments`, '-f', `body=${note}`])
            recordLedger(created.id, issue.number, 'malformed-note')
            console.log(`#${issue.number} MALFORMED — annotated`)
            actions++
        }
    }
    // #1571 addendum (Jon via Claude): `**Default:**` without a `question`
    // label = a question that bypassed jonq — #1544/#1557 rode un-swept and
    // un-mailed exactly like that. Flag once per issue; cheap body filter
    // first, comment fetches only for candidates.
    for (const raw of openIssues(null)) {
        const labels = (raw.labels || []).map((l) => (typeof l === 'string' ? l : l.name))
        if (raw.pull_request || labels.includes(QUESTION_LABEL) || !hasDefaultLine(raw.body)) continue
        const issue = { ...toIssue(raw), comments: commentsOf(raw.number) }
        if (!unlabeledQuestions([issue]).length) continue
        if (opts.dry) { console.log(`DRY #${issue.number} unlabeled question — annotate`); actions++; continue }
        const created = ghJson(['repos/' + REPO + `/issues/${issue.number}/comments`, '-f',
            `body=${UNLABELED_FLAG} — this issue carries a **Default:** line but no \`question\` label, so the sweep can never resolve it (#1571). Lanes file questions only through scripts/jonq.mjs: add the \`question\` label if this is one, or drop the Default: line if it isn't.`])
        recordLedger(created.id, issue.number, 'unlabeled-flag')
        console.log(`#${issue.number} UNLABELED QUESTION — annotated`)
        actions++
    }
    console.log(`sweep: ${actions} action${actions === 1 ? '' : 's'}`)
}

function cmdList(opts) {
    const rows = openIssues(QUESTION_LABEL).map((raw) => {
        const issue = { ...toIssue(raw), comments: commentsOf(raw.number) }
        const { state, defaultText, deadline } = decide(issue, new Date(), ledgerIds())
        return { number: issue.number, title: issue.title, labels: issue.labels, state, defaultText, deadline: deadline ? deadline.toISOString() : null }
    }).filter((r) => !opts.lane || opts.lane === 'all' || r.labels.includes(laneLabel(opts.lane)))
    if (opts.json) { console.log(JSON.stringify(rows)); return }
    if (!rows.length) { console.log('no open questions'); return }
    for (const r of rows) {
        console.log(`#${r.number} [${r.state}] ${(r.labels.find((l) => l.startsWith('lane:')) || 'lane:?')} ${r.title}`)
        if (r.deadline) console.log(`    deadline ${r.deadline}  default: ${r.defaultText}`)
    }
}

// #3087 fix 2 — the safe channel for a lane's factual update on a question
// issue: stamps the #1418 robot grammar (`FORGE (<lane>): …`), posts, and
// ledger-records the id. A bare comment on a question issue is Jon's answer
// to the sweep (#3079/#3054/#2844 — three false closes); this removes the
// need to shape-guess lane bookkeeping.
function cmdNote(opts, now) {
    const positional = opts._ || []
    const n = Number(positional[0])
    if (!Number.isInteger(n) || n <= 0) {
        console.error('usage: jonq.mjs note <n> [--lane <lane>] [--text "…" | text…]')
        process.exit(2)
    }
    const text = opts.text != null ? opts.text : positional.slice(1).join(' ')
    if (!text || !text.trim()) {
        console.error('jonq note refused: empty text — a note with nothing to say is not a note')
        process.exit(2)
    }
    const raw = ghJson(`repos/${REPO}/issues/${n}`)
    const labels = (raw.labels || []).map((l) => (typeof l === 'string' ? l : l.name))
    const lane = opts.lane || (labels.find((l) => l.startsWith('lane:')) || '').replace('lane:', '')
    if (!lane) {
        console.error(`jonq note refused: #${n} carries no lane: label — pass --lane <lane> so the stamp names the writer`)
        process.exit(2)
    }
    const body = noteStamp(lane, text)
    if (opts.dry) { console.log(`DRY would post on #${n}: ${body}`); return }
    const created = ghJson(['repos/' + REPO + `/issues/${n}/comments`, '-f', `body=${body}`])
    recordLedger(created.id, n, 'note')
    console.log(`#${n} noted (ledger id ${created.id}): ${body}`)
}

const argv = process.argv.slice(2)
const cmd = argv[0]
const opts = parseArgs(argv.slice(1))
const now = new Date()
switch (cmd) {
    case 'ask': await cmdAsk(opts, now); break
    case 'note': cmdNote(opts, now); break
    case 'sweep': cmdSweep(opts, now); break
    case 'list': cmdList(opts); break
    case 'halt': console.log(halted(openIssues(null).map(toIssue)) ? 'yes' : 'no'); break
    case 'steer': {
        const n = steerIssue(openIssues(null).map(toIssue), OWNER)
        console.log(n == null ? '' : `#${n}`)
        break
    }
    case 'claim': {
        const n = claimOrder(openIssues(null).map(toIssue), OWNER)
        console.log(n == null ? '' : `#${n}`)
        break
    }
    case 'digest': {
        // The questions-digest body (#1201): every open question with its
        // state/deadline/default, then the runway line ("Builder: ~2.5 days
        // queued · QA: ~0.5 day") so Jon sees how long the board has left
        // without opening it. stdout is the contract — wherever the mail
        // wrapper lives, this is the body it sends.
        const issues = openIssues(null).map(toIssue)
        const questions = openIssues(QUESTION_LABEL).map((raw) => {
            const issue = { ...toIssue(raw), comments: commentsOf(raw.number) }
            const { state, defaultText, deadline } = decide(issue, new Date(), ledgerIds())
            return {
                number: issue.number, title: issue.title, state, defaultText,
                deadline: deadline ? deadline.toISOString() : null,
                lane: (issue.labels.find((l) => l.startsWith('lane:')) || '').replace('lane:', ''),
            }
        })
        let runway = null
        try {
            const closed = (label) => {
                const rows = []
                for (let page = 1; page <= 3; page++) {
                    const chunk = ghJson([`repos/${REPO}/issues?state=closed&labels=${label}&per_page=100&page=${page}`,
                        '--jq', '[.[] | {closed_at}]'])
                    rows.push(...chunk)
                    if (chunk.length < 100) break
                }
                return rows
            }
            runway = computeRunway({ issues, closedBuilder: closed('building'), closedQa: closed('feedback'), now: Date.now() })
        } catch { /* offline: the digest still ships, minus the runway line */ }
        // #1354 — if the warden's sleep ledger says the Studio was down, the
        // digest says so first. Ledger path is overridable for the harness and
        // for other machines; a missing file is just a machine that stayed up.
        // #1392 — the churn ledger rides right after: ticks landed, but a box
        // dark-waking every few minutes was effectively down too.
        // #1401 — and the LIVE stamp rides before both: "asleep RIGHT NOW
        // since HH:MM" is the excuse that outranks its own retrospective.
        let sleep = null
        let churn = null
        let live = null
        try {
            const led = JSON.parse(readFileSync(process.env.FORGE_ASLEEP || '/tmp/forge/asleep.json', 'utf8'))
            sleep = sleepLine(led.windows, now)
            churn = churnLine(led.churns, now)
            live = liveLine(led.asleep, now.getTime())
        } catch { /* no ledger: nothing to report */ }
        console.log(digestText({ questions, runway, sleep, churn, live, now }))
        break
    }
    default:
        console.error('usage: jonq.mjs ask|note|sweep|list|halt|steer|claim|digest [opts]')
        process.exit(2)
}
