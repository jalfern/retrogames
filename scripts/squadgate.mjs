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
//      claimable `squad:<game>` issue (not built, not parked — #8257) the
//      lane falls back to the default queue — but first it WAITS for the
//      replan the dry shelf triggered (#8295): while a director pass is
//      running (fresh hat), or one warden pass past the shelf stamping dry.
//      The warden pulse says so. And a wet slice fences only while it is
//      workable: a game directory held by a live building lane counts the
//      shelf dry (#10894).
//
// Output: one line — `ALLOW`, or `REFUSE <reason>`. Always exit 0: the
// verdict is the first word, the caller's job. FAIL-OPEN by law (same as
// every warden helper): a missing dir, an unreachable repo or a broken gate
// answers ALLOW and never stops the factory — squadcheck is the LOUD half
// that fails CI on a malformed config instead.
//
// #8464 — the scout-claim exemption: with `FORGE_SCOUT=1` in the environment
// (a warden-kicked session sets it; both claim scripts inherit it) the
// item-6 fallback does NOT fence an issue FRESH within
// `FORGE_SCOUT_WINDOW_MS` (default 6 h) of creation — the warden's kick is
// the more specific, more recent directive than the standing shelf fence.
// Rule 1, the claim scripts' live-holder and gapdedup checks, and the fence
// itself for stale issues all stand.
//
// usage: squadgate.mjs <issue> <lane-id> [--squads <dir>] [--repo <owner/name>]
//        (--squads/--repo exist for squadcheck's fixtures; production callers
//        pass just the two positions and the gate reads the checkout's own
//        scripts/squads dir and jalfern/retrogames.)

import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseSquadsDir, squadSlug, titleSquadSlug } from './lib/squads.mjs'
import { shelfOpen, gameHeldByBuilding } from './lib/lanes.mjs'
import { anyLaneLive, WINDOW_MIN } from './lib/lanelive.mjs'
import { directorOf, norm, readSquadJson, storeRoot } from './lib/squadplan.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
// #8295: one warden pass — launchd runs the warden every 10 minutes (the
// header of scripts/warden.sh). The grace a laneless squad lane waits for
// the replan its dry shelf triggered before the default-queue fallback may
// resume; FORGE_FALLBACK_WAIT_MS overrides it (fixture tests).
const WARDEN_PASS_MS = 10 * 60 * 1000
// #8464: freshness is the mechanical proxy for "filed this session" — all
// lanes share the jalfern account, so the creator cannot distinguish them.
// 6 h covers one LANES time-box plus a build-and-ship tail; the fixture
// tests override it (FORGE_SCOUT_WINDOW_MS).
const SCOUT_WINDOW_MS = 6 * 3600 * 1000
const scout = /^(1|true|yes|on)$/i.test(process.env.FORGE_SCOUT || '')
const scoutWindowMs = Number(process.env.FORGE_SCOUT_WINDOW_MS || SCOUT_WINDOW_MS)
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
    fetched = JSON.parse(gh(['api', `repos/${flag('repo', 'jalfern/retrogames')}/issues/${n}`, '--jq', '{title, labels: [.labels[].name], createdAt: .created_at}']))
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

// #8464 scout exemption: a warden-kicked session sets FORGE_SCOUT=1; with it,
// an issue FRESH within the window skips the item-6 shelf fence entirely —
// the kick is the more specific, more recent directive than the standing
// fence. Rule 1 (above), the claim scripts' live-holder/gapdedup checks, and
// the fence for stale issues all stand. Freshness is the mechanical proxy for
// "filed this session"; a missing/unparseable timestamp fails OPEN (law).
if (scout) {
    const created = Date.parse(fetched.createdAt || '')
    if (!Number.isFinite(created) || Date.now() - created < scoutWindowMs) allow()
}

// Item 6 fallback: allowed only while the squad's shelf is dry. The shelf is
// the open `squad:<game>` issues a lane can actually CLAIM: not a PR (#7991),
// not being built, not parked (#8257 — the planner's parked() labels and
// the STALLED: title prefix keep that work off EVERY lane's ladder; counting
// it wet stranded a squad lane on a game whose squad work was all held or
// parked while the plain queue waited — the #8220 lane-b deadlock), and not
// held by a LIVE claim (#12639 — the claim lock is the comment record, not
// the derived `building` label whose POST can silently fail (forge-claim.
// sh:120); a slice with a live claim comment or an open PR is unworkable,
// exactly like #10894's building-label hold). The predicate is SHARED with
// the planner (lib/lanes.mjs — `shelfOpen`), never copied: gate and ladder
// must not disagree about what is claimable. A broken count fails open
// (ALLOW) rather than stranding the lane.
try {
    // Rows, not counts: gh's built-in jq emits one TSV line per issue —
    // number, labels, title, title LAST so a tab inside it cannot shift the
    // fields. Filtering is client-side so the shared shelfOpen() is the only
    // source of the predicate. --paginate concatenates the pages' lines.
    const rows = gh(['api', '--paginate',
        `repos/${flag('repo', 'jalfern/retrogames')}/issues?state=open&labels=squad%3A${encodeURIComponent(sq.game)}&per_page=100`,
        '--jq', '.[] | select(.pull_request == null) | [(.number | tostring), ([.labels[].name] | join("|")), .title] | join("\t")'])
    const wet = []
    for (const row of rows.split('\n')) {
        if (!row.trim()) continue
        const [num, labelField, ...titleParts] = row.split('\t')
        if (!num) continue
        const labels = labelField ? labelField.split('|') : []
        if (!shelfOpen({ title: titleParts.join('\t'), labels })) continue
        wet.push(num)
    }
    // #12639: wet ≠ unworkable. Before counting, drop the slices SOMEONE's
    // live claim holds: the repo-wide windowed comment page (the warden's own
    // liveness feed — anyLaneLive is its per-slice verdict: one namespace,
    // one 90-min window, the same three releases as forge-claim.sh
    // holder()) grouped by issue, then the open-PR bodies for the rest.
    // INCONCLUSIVE/FAIL count as held: the gate must never strand a lane
    // behind a claim it cannot see. STALE frees the slice (the record's own
    // window expired — the claim is dead, same as the warden's read).
    const nowMs = Date.now()
    let shelf = wet.length
    if (wet.length) {
        const byIssue = new Map()
        const since = encodeURIComponent(new Date(nowMs - WINDOW_MIN * 60000).toISOString())
        const page = gh(['api',
            `repos/${flag('repo', 'jalfern/retrogames')}/issues/comments?per_page=100&sort=created&direction=desc&since=${since}`,
            '--jq', '.[] | {issue_url, body, created_at}'])
        for (const line of page.split('\n')) {
            if (!line.trim()) continue
            const c = JSON.parse(line)
            const num = Number(String(c.issue_url || '').split('/').pop())
            if (!Number.isFinite(num)) continue
            const arr = byIssue.get(num) || []
            arr.push(c)
            byIssue.set(num, arr)
        }
        const held = new Set()
        const rest = []
        for (const num of wet) {
            const v = anyLaneLive(byIssue.get(Number(num)) || [], nowMs).verdict
            if (v === 'LIVE' || v === 'INCONCLUSIVE' || v === 'FAIL') held.add(num)
            else rest.push(num)
        }
        if (rest.length) {
            const pulls = gh(['api',
                `repos/${flag('repo', 'jalfern/retrogames')}/pulls?state=open&per_page=100`,
                '--jq', '.[] | {number, body}'])
            const bodies = []
            for (const line of pulls.split('\n')) {
                if (!line.trim()) continue
                bodies.push(String(JSON.parse(line).body || ''))
            }
            for (const num of rest) {
                if (bodies.some((b) => new RegExp(`#${num}\\b`).test(b))) held.add(num)
            }
        }
        shelf -= held.size
    }
    // #10894: workability — a wet slice fences a lane only while a squad lane
    // can WORK it. An open `building`/`building-qa` issue on this squad's game
    // means a live lane holds the game's directory (LANES.md's parallel-lane
    // law: no other lane may touch src/games/<game>/), so the shelf's slices
    // are unworkable: count the shelf dry and fall through to the #8295 wait
    // instead of stranding the lane behind a slice it can never claim (#10887).
    // Two queries — gh's labels= is AND-comma, so `building` and `building-qa`
    // need separate fetches — same TSV shape (title last), same fail-open
    // try/catch. The predicate is SHARED (lib/lanes.mjs gameHeldByBuilding),
    // never copied. Only runs while shelf > 0: a dry shelf never queries.
    const heldRows = (label) => gh(['api', '--paginate',
        `repos/${flag('repo', 'jalfern/retrogames')}/issues?state=open&labels=${label}&per_page=100`,
        '--jq', '.[] | select(.pull_request == null) | [(.number | tostring), ([.labels[].name] | join("|")), .title] | join("\t")'])
        .split('\n')
        .filter((row) => row.trim())
        .map((row) => {
            const [, labelField, ...titleParts] = row.split('\t')
            return { title: titleParts.join('\t'), labels: labelField ? labelField.split('|') : [] }
        })
    if (shelf > 0 && !gameHeldByBuilding([...heldRows('building'), ...heldRows('building-qa')], sq.game, squads)) {
        refuse(`lane ${lane} is on squad "${sq.game}" — take its squad:${sq.game} issues (the shelf is not dry)`)
    }
    // #8295: a laneless squad lane WAITS for the replan the dry shelf
    // triggered before it falls back to the default queue — while a director
    // pass is actively planning (a fresh hat), or inside one warden pass of
    // the shelf being stamped dry. The warden's pulse stamps `shelfDryAt`
    // (director.mjs stampShelfDry); a state change — the shelf wet again —
    // clears it. Fail-open everywhere: no store, no stamp, a dead hat → the
    // old immediate fallback stands — the gate must never strand a lane.
    //
    // #9709: the wait is measured from the stamp ONCE per dry episode. A
    // lane that has waited a full warden pass past it is not re-fenced by
    // the same dry shelf — not by the window, and not by a hat re-taken
    // inside the episode: the re-take IS the stall (every answered pass
    // used to re-arm the fence against the lanes that already waited it
    // out). The claimant's OWN hat still ends its claim: the director
    // claims no queue work, waited or not.
    const squadJson = readSquadJson(storeRoot(sq.game, { root: flag('store') }))
    if (squadJson) {
        const dryAt = squadJson.shelfDryAt ? Date.parse(squadJson.shelfDryAt) : NaN
        const waitMs = Number(process.env.FORGE_FALLBACK_WAIT_MS || WARDEN_PASS_MS)
        const waitedOut = Number.isFinite(dryAt) && Date.now() - dryAt >= waitMs
        const hat = directorOf(squadJson)
        if (hat) {
            if (norm(hat) === norm(lane)) {
                refuse(`lane ${lane} holds the ${sq.game} hat — finish the pass or \`end\` it; the director claims no queue work`)
            }
            if (!waitedOut) {
                refuse(`lane ${lane} is on squad "${sq.game}" — a director pass is running (lane ${hat}); wait for the replan, not the default queue`)
            }
        }
        if (Number.isFinite(dryAt) && !waitedOut) {
            refuse(`lane ${lane} is on squad "${sq.game}" — the dry shelf triggered a replan at ${squadJson.shelfDryAt}; wait one warden pass before falling back`)
        }
    }
} catch { /* fail open */ }
allow()