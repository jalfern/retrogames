#!/usr/bin/env node
// squadgate.mjs — the claim-time half of the #7557 fence.
//
// The planner (lib/lanes.mjs) and the stage pickers (lib/idle.mjs) decide
// what a lane is KICKED at; this gate decides what a lane may CLAIM when it
// reaches for an issue itself. One rule, both claim scripts (forge-claim.sh
// for builders, qa-claim.sh for QA lanes — lane id matches by name in either
// namespace, so a squad on `mini` fences the QA mini lane on that machine
// too):
//
//   1. an issue labelled `squad:<game>` is claimable ONLY by a lane inside
//      that game's squad;
//   2. a lane inside a squad claims ONLY that squad's issues — with ONE
//      exception (#7557 item 6): when the squad's shelf holds no open,
//      unbuilt `squad:<game>` issue the lane falls back to the default
//      queue until brief 4's director exists, and the warden pulse says so.
//
// Output: one line — `ALLOW`, or `REFUSE <reason>`. Always exit 0: the
// verdict is the first word, the caller's job. FAIL-OPEN by law (same as
// every warden helper): a missing dir, an unreachable repo or a broken gate
// answers ALLOW and never stops the factory — squadcheck is the LOUD half
// that fails CI on a malformed config instead.
//
// usage: squadgate.mjs <issue> <lane-id> [--squads <dir>] [--repo <owner/name>]
//        (--squads/--repo exist for squadcheck's fixtures; production callers
//        pass just the two positions and the gate reads the checkout's own
//        scripts/squads dir and jalfern/retrogames.)

import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseSquadsDir, squadSlug, titleSquadSlug } from './lib/squads.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const flag = (name, dflt) => {
    const i = argv.indexOf(`--${name}`)
    return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt
}
const pos = argv.filter((a, i) => !a.startsWith('--') && !(argv[i - 1] || '').startsWith('--'))
const [issueArg, lane] = pos

const GH = process.env.GH || 'gh'
const gh = (args) => execFileSync(GH, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

const allow = () => { console.log('ALLOW'); process.exit(0) }
const refuse = (reason) => { console.log(`REFUSE ${reason}`); process.exit(0) }

if (!issueArg || !lane) { console.error('usage: squadgate.mjs <issue> <lane-id>'); process.exit(2) }
const n = String(issueArg).replace(/^#/, '')
if (!/^\d+$/.test(n)) { console.error(`squadgate: issue "${issueArg}" is not a number`); process.exit(2) }

// Fail-open everywhere below: any throw answers ALLOW (a gate that can stop
// the factory is worse than no gate — #7557 fences planning, it must not
// brick claims on a bad afternoon).
let squads
try { squads = parseSquadsDir(flag('squads', join(ROOT, 'scripts', 'squads'))) } catch { allow() }

let fetched
try {
    fetched = JSON.parse(gh(['api', `repos/${flag('repo', 'jalfern/retrogames')}/issues/${n}`, '--jq', '{title, labels: [.labels[].name]}']))
} catch { allow() }
const labels = fetched && Array.isArray(fetched.labels) ? fetched.labels : null
if (!labels) allow()

const slugOf = (name) => (name.startsWith('squad:') ? squadSlug(name.slice('squad:'.length)) : null)
const squadLabels = labels.map(slugOf).filter(Boolean)

// Rule 1: a squad issue, and this lane is not its squad's lane. Two carriers
// (#7557 item 2): the `squad:<game>` label, and the game the TITLE names —
// an unlabeled player report on a squad game is squad work the moment the
// squad exists (the warden triage labels what it can at arrival; the title
// match covers the rest, same idiom as the settled list's namesSettled).
let mine = null
if (squadLabels.length) {
    mine = squads.find((s) => squadLabels.includes(s.game)) || null
    // No config for the label's slug = the squad was unfocused (or never
    // formed): the label is stale and the issue is plain queue work again —
    // unfocus restores today's behaviour exactly, so fall through.
} else {
    const tslug = titleSquadSlug(fetched.title, squads)
    if (tslug) mine = squads.find((s) => s.game === tslug) || null
}
if (mine) {
    if (!mine.lanes.includes(lane)) refuse(`#${n} is squad:${mine.game} work (label or title) — the squad's lanes claim it, not lane ${lane}`)
    // The lane's own squad: allow (fall through).
    allow()
}

// Rule 2: this lane is inside a squad and reaches for a plain issue.
const sq = squads.find((s) => s.lanes.includes(lane))
if (!sq) allow() // no squad: the whole queue is yours, as today

// Item 6 fallback: allowed only while the squad's shelf is dry. Count the
// open `squad:<game>` issues that are not yet being built; a broken count
// fails open (ALLOW) rather than stranding the lane.
try {
    // --paginate + --jq emits one count per page — sum them.
    // #7991: the issues API returns PULL REQUESTS in the same list — a squad
    // label on an open PR (work in flight on a pushed branch) is not a free
    // squad ISSUE, and counting it fenced lanes off warden-kicked items while
    // the shelf held nothing claimable. select(.pull_request == null) first.
    // #8255: an issue that is itself unclaimable is not a free shelf item —
    // `waiting-jon`/`question` issues (fenced by definition: nobody can claim
    // them, and a question may sit for days on a jonq deadline) must not keep
    // a squad lane fenced off from plain work. Exclude building, building-qa,
    // waiting-jon and question (OR semantics — any one of them disqualifies).
    const pages = gh(['api', '--paginate',
        `repos/${flag('repo', 'jalfern/retrogames')}/issues?state=open&labels=squad%3A${encodeURIComponent(sq.game)}&per_page=100`,
        '--jq', '[.[] | select(.pull_request == null) | select((.labels | map(.name) | map(. == "building" or . == "building-qa" or . == "waiting-jon" or . == "question") | any) | not)] | length'])
    const shelf = pages.split('\n').map((s) => Number(s.trim())).filter(Number.isFinite)
        .reduce((a, b) => a + b, 0)
    if (shelf > 0) {
        refuse(`lane ${lane} is on squad "${sq.game}" — take its squad:${sq.game} issues (the shelf is not dry)`)
    }
} catch { /* fail open */ }
allow()