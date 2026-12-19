#!/usr/bin/env node
// criticseat.mjs — the trigger half of the #7941 critic seat.
//
// The judge exists (scripts/critic.mjs, #7781) and the merge gate reads its
// marker (scripts/lib/criticgate.mjs, inside forge-merge.sh) — but NOTHING
// ran the judge: squad PRs carried no `squad:<game>` label, so the gate
// skipped them all and the critic was decorative (#7941's #7901 finding,
// answered on the issue: PRs #7919/#7924/#7898 merged unlabeled and
// unjudged). This script is the missing kicker. The warden calls it once per
// squad per tick (fail-open, like every warden helper); for the squad's seat
// lane it:
//
//   1. scans the open NON-DRAFT PRs (oldest first) and finds the slice issue
//      each closes — GraphQL closingIssuesReferences (the honest source; REST
//      `closing_issues` answers empty on this repo), then `Closes/Fixes/
//      Resolves #N` in the body, then the repo's title convention `(#N)`;
//   2. a PR whose slice carries `squad:<slug>` gets that label if it lacks it
//      (item 2: "the PR gets the squad label automatically, from the slice
//      issue it closes") — and the SELF check runs BEFORE the label: a PR the
//      seat's own lane built is never labeled, never judged (item 6: the gate
//      would demand a verdict the seat may not post — a deadlock, not a gate);
//   3. player-visible (any src/ or public/ file — the gate's own rule) and
//      carrying no trusted CRITIC marker at the CURRENT head -> kick the
//      seat: write <dir>/critic-<lane> (PR number + squad slug; forge.sh
//      consumes it as a CRITIC-SEAT prompt) and `launchctl kickstart` the
//      seat's OWN job (the warden's kick law — never a direct forge.sh run).
//      One kick per invocation: one seat, one verdict per fire. A marker
//      whose store record proves ZERO successful judge calls is an artifact,
//      not a verdict (#8462): the same head stays a kick candidate.
//   4. every visible PR whose verdict is missing or stale and whose kick was
//      SUPPRESSED prints a WAITING/SELF line — the pulse says so (item 5: a
//      build lane waiting on a verdict does not idle, it says so).
//
// Guards: the seat's session alive (its own PAT) -> WAITING, not a second
// kick; a kick for the same PR+head inside THROTTLE_MIN -> WAITING (a changed
// head re-arms immediately — a stale verdict never gates, so a stale-head PR
// is a kick candidate); the seat job missing/not loaded -> named, never
// silent. State: <dir>/criticseat-state.json ({ "<pr>": { head, at } }).
//
// usage: criticseat.mjs --squad <slug> --lane <id> --job <launchd-job>
//        [--pat <pgrep-regex>] [--squads <dir>] [--repo <owner/name>]
//        [--dir <state dir>] [--dry]
// GH / PGREP / LAUNCHCTL env overrides exist for the checks' fixtures.
// Exit is ALWAYS 0: the trigger is a warden helper — it fails open and says
// what it saw; squadcheck is the loud half.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { parseSquadsDir } from './lib/squads.mjs'
import { zeroCallRecord } from './lib/zerocall.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const flag = (name, dflt) => {
    const i = argv.indexOf(`--${name}`)
    return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt
}
const has = (name) => argv.includes(`--${name}`)

const GH = process.env.GH || 'gh'
const PGREP = process.env.PGREP || 'pgrep'
const LAUNCHCTL = process.env.LAUNCHCTL || 'launchctl'
const repo = flag('repo', 'jalfern/retrogames')
const dir = flag('dir', '/tmp/forge')
const dry = has('dry')
const THROTTLE_MIN = 45
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])

const out = (line) => console.log(`criticseat: ${line}`)
const gh = (args, opts = {}) => execFileSync(GH, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 32 * 1024 * 1024, ...opts })

// ---- the seat: config law first (lib/squads.mjs owns it) ----
const squadArg = flag('squad', '')
const lane = flag('lane', '')
const job = flag('job', '')
const pat = flag('pat', '')
const squadsDir = flag('squads', join(ROOT, 'scripts', 'squads'))

let squad = null
try {
    squad = parseSquadsDir(squadsDir).find((s) => s.game === squadArg) || null
} catch (e) {
    out(`config unreadable (${String(e.message).split('\n')[0].slice(0, 120)}) — no trigger this tick`)
    process.exit(0)
}
if (!squad) { out(`no squad "${squadArg || '?'}" — nothing to trigger`); process.exit(0) }
if (!squad.critic) { out(`squad "${squad.game}" has no critic seat — the gate stays decorative until one is named (#7941)`); process.exit(0) }
if (squad.critic !== lane) { out(`seat is lane "${squad.critic}", invoked lane "${lane}" — standing down (config drift)`); process.exit(0) }

// ---- small readers ----
// PR comments AND issue comments live on the same endpoint (GitHub files PR
// comments under issues/) — one reader for both.
const commentsOf = (n) => {
    try {
        // The API field is created_at (snake_case); aliasing it to createdAt
        // keeps the downstream shape — selecting bare `createdAt` yields null
        // and the newest-verdict sort silently returns the OLDEST marker (#8028,
        // the twin of criticgate's #8027, fixed the same way in PR #7968).
        return JSON.parse(gh(['api', `repos/${repo}/issues/${n}/comments`, '--jq',
            '[.[] | {body, createdAt: .created_at, author_association, user: .user.login}]']))
    } catch { return [] }
}
// The newest trusted CRITIC marker on a PR (criticgate's own rules — the
// trigger only decides WHETHER to kick; the gate still decides the merge).
const newestVerdict = (comments) => comments
    .filter((c) => TRUSTED.has(String(c.author_association || '').toUpperCase()))
    .map((c) => {
        const m = /^\s*CRITIC:\s*(PASS|REJECT)\b/im.exec(c.body || '')
        if (!m) return null
        const h = /^head:\s*([0-9a-f]{7,40})/im.exec(c.body || '')
        const st = /^store:\s*(\S+)/im.exec(c.body || '')
        const sh = /^sha256:\s*([0-9a-f]{64})/im.exec(c.body || '')
        return { verdict: m[1].toUpperCase(), head: h ? h[1].toLowerCase() : null, at: c.createdAt, store: st ? st[1] : '', sha256: sh ? sh[1].toLowerCase() : '' }
    })
    .filter(Boolean)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null
// #8462: a marker whose store record proves ZERO successful judge calls
// rendered no judgment — an infrastructure artifact, not a verdict. The
// trigger must be able to re-kick the SAME head on one; an unverifiable
// marker (no store line, hash mismatch, unreadable record) keeps the
// conservative read and still counts as "nothing to do".
const isArtifact = (v) => {
    if (!v || !v.store || !v.sha256) return false
    const root = process.env.FORGE_SQUAD_STORE || join(homedir(), 'Dev', 'forge-squads')
    return zeroCallRecord(root, v.store, v.sha256)
}
// The newest non-release claim on an issue -> its lane, or null (#1234's
// namespace, widened by #3072; the releases free the item, exactly like
// kick_lane's holder() and forge-claim.sh read them).
const newestClaimLane = (comments) => {
    const ns = comments.filter((c) => /^(QA|FORGE) \(([a-z0-9-]+)\):/.test(c.body || ''))
    for (let i = ns.length - 1; i >= 0; i--) {
        const body = ns[i].body || ''
        if (/^(QA|FORGE) \([a-z0-9-]+\): (yielding|claim dead|waiting on Jon)/.test(body)) continue
        // #8001: the critic seat's own report is not a builder claim. The seat
        // comments under the lane namespace (the seat prompt mandates a comment
        // starting "FORGE ($SLOT):"), so without this the seat's verdict report
        // reads as the builder's newest voice -> SELF -> the seat is never
        // kicked for a fresh head (#7968 sat held since 05:54Z on one).
        // Prefix-scoped on purpose: a builder comment that merely mentions the
        // critic seat mid-prose is still a claim (#7941 item 6 needs that).
        // #9125: the prose after the lane colon is free-form — the seat's
        // report opened "FORGE (e): — critic seat report, …", so the exclusion
        // tolerates dashes and spaces between the colon and the words.
        if (/^(QA|FORGE) \([a-z0-9-]+\): *(?:[-–—] *)*critic seat\b/i.test(body)) continue
        // A line-start verdict marker is a verdict, not a claim either.
        if (/^\s*CRITIC:\s*(PASS|REJECT)\b/im.test(body)) continue
        const m = /^(QA|FORGE) \(([a-z0-9-]+)\):/.exec(body)
        if (m) return m[2] // group 1 is the namespace, group 2 the lane id
    }
    return null
}
// The slice issue a PR closes: GraphQL first (REST `closing_issues` lies
// empty on this repo — verified on #7924/#7919/#7898, answered on #7941),
// then the body's closing keyword, then the title's trailing `(#N)`.
const findSlice = (p) => {
    try {
        const [owner, name] = repo.split('/')
        const q = `query { repository(owner:"${owner}", name:"${name}") { pullRequest(number:${p.number}) { closingIssuesReferences(first:5) { nodes { number } } } } }`
        const r = JSON.parse(gh(['api', 'graphql', '-f', `query=${q}`]))
        const nodes = r?.data?.repository?.pullRequest?.closingIssuesReferences?.nodes || []
        if (nodes.length) return { number: Number(nodes[0].number), source: 'closing-issue' }
    } catch { /* fall through */ }
    const m = /(?:closes|closed|fixes|fixed|resolves|resolved)\s+#(\d+)/i.exec(p.body || '')
    if (m) return { number: Number(m[1]), source: 'body keyword' }
    const t = [...String(p.title || '').matchAll(/\(#(\d+)\)/g)]
    if (t.length) return { number: Number(t[t.length - 1][1]), source: 'title (#N)' }
    return null
}

// ---- state: the throttle per PR+head ----
const stateFile = join(dir, 'criticseat-state.json')
let state = {}
try { state = JSON.parse(readFileSync(stateFile, 'utf8')) } catch { /* fresh */ }
const saveState = () => {
    try {
        mkdirSync(dir, { recursive: true })
        const entries = Object.entries(state).sort((a, b) => String(b[1].at).localeCompare(String(a[1].at))).slice(0, 100)
        writeFileSync(stateFile, `${JSON.stringify(Object.fromEntries(entries), null, 1)}\n`)
    } catch { /* state is a throttle, never a law */ }
}

// ---- the seat's own liveness (the lane's PAT — the warden's witness) ----
const seatLive = () => {
    if (!pat) return false
    try { execFileSync(PGREP, ['-f', pat], { stdio: 'ignore' }); return true } catch { return false }
}
const jobLoaded = () => {
    if (!job) return false
    try { execFileSync(LAUNCHCTL, ['print', `gui/${execFileSync('id', ['-u'], { encoding: 'utf8' }).trim()}/${job}`], { stdio: 'ignore' }); return true } catch { return false }
}

// ---- scan ----
let prs
try {
    prs = JSON.parse(gh(['pr', 'list', '--repo', repo, '--state', 'open',
        '--json', 'number,title,body,headRefOid,labels,isDraft']))
} catch (e) {
    out(`cannot list PRs (${String(e.message).split('\n')[0].slice(0, 120)}) — no trigger this tick`)
    process.exit(0)
}
prs = (prs || []).filter((p) => !p.isDraft).sort((a, b) => a.number - b.number)

const want = `squad:${squad.game}`
for (const p of prs) {
    const head = String(p.headRefOid || '').toLowerCase()
    const prLabels = (p.labels || []).map((l) => l.name || l)
    const slice = findSlice(p)
    if (!slice) continue
    let issue = null
    try { issue = JSON.parse(gh(['api', `repos/${repo}/issues/${slice.number}`, '--jq', '{number,title,labels:[.labels[].name]}'])) } catch { continue }
    if (!issue || !(issue.labels || []).includes(want)) continue // not this squad's slice
    const head7 = head.slice(0, 7)

    // Item 6 — never the judge of its own work, BEFORE any label: a self-built
    // PR the seat labeled would deadlock (the gate demands a verdict the seat
    // may not post). The slice issue's newest claim names the builder.
    const claimLane = newestClaimLane(commentsOf(slice.number))
    if (claimLane === lane) {
        out(`SELF pr #${p.number} slice #${slice.number} — built by lane ${lane} (the seat's own lane): never the judge of its own work (#7941 item 6)`)
        continue
    }

    // Item 2 — the squad label, from the slice issue it closes.
    if (!prLabels.includes(want)) {
        if (dry) out(`DRY-LABEL pr #${p.number} ${want} (from slice #${slice.number}, ${slice.source})`)
        else {
            try {
                gh(['pr', 'edit', String(p.number), '--repo', repo, '--add-label', want])
                out(`LABEL pr #${p.number} ${want} (from slice #${slice.number}, ${slice.source})`)
            } catch (e) { out(`LABEL pr #${p.number} FAILED (${String(e.message).split('\n')[0].slice(0, 120)})`) }
        }
    }

    // Player-visible — the gate's own rule (any src/ or public/ file).
    let files = []
    try { files = JSON.parse(gh(['pr', 'view', String(p.number), '--repo', repo, '--json', 'files'])).files || [] } catch { continue }
    const visible = files.some((f) => /^(src|public)\//.test(f.path || f))
    if (!visible) {
        out(`SKIP pr #${p.number} — squad slice but nothing a player can see (no src/ or public/ in ${files.length} changed): the critic skips it`)
        continue
    }

    // A trusted verdict at the CURRENT head is the only state that needs
    // nothing. Stale or missing -> kick candidate. #8462: a verdict whose
    // store record proves zero successful judge calls is an artifact — no
    // judgment was rendered — so the same head stays a kick candidate.
    const v = newestVerdict(commentsOf(p.number))
    const vAtHead = !!(v && v.head && (head.startsWith(v.head) || v.head.startsWith(head)))
    const artifact = vAtHead && isArtifact(v)
    if (vAtHead && !artifact) {
        out(`VERDICT pr #${p.number} — CRITIC: ${v.verdict} at head ${head7}: nothing to do`)
        continue
    }
    const why = artifact
        ? `artifact ${v.verdict} at ${head7} — its store record proves zero successful judge calls (#8462): no judgment`
        : v ? `stale ${v.verdict} at ${String(v.head || '?').slice(0, 7)}` : 'no verdict'
    if (artifact) out(`ARTIFACT pr #${p.number} slice #${slice.number} — ${why}; kick candidate`)

    // Throttle: a kick for THIS head inside the window is not repeated.
    const st = state[String(p.number)]
    if (st && st.head === head) {
        const ago = Math.floor((Date.now() - new Date(st.at).getTime()) / 60000)
        if (Number.isFinite(ago) && ago < THROTTLE_MIN) {
            out(`WAITING pr #${p.number} slice #${slice.number} — ${why} at head ${head7}; kicked ${ago}m ago (<${THROTTLE_MIN}m throttle): the build lane waits, the pulse says so (#7941 item 5)`)
            continue
        }
    }
    if (seatLive()) {
        out(`WAITING pr #${p.number} slice #${slice.number} — ${why} at head ${head7}; seat lane ${lane} is live (pgrep): the verdict waits for the next free tick`)
        continue
    }
    if (!job || !jobLoaded()) {
        out(`WAITING pr #${p.number} slice #${slice.number} — ${why} at head ${head7}; seat job ${job || '(none)'} ${job ? 'not loaded' : 'missing'}: cannot kick, named not silent`)
        continue
    }

    // KICK — one per invocation (one seat, one verdict per fire).
    if (dry) {
        out(`DRY-KICK pr #${p.number} slice #${slice.number} head ${head7} — would write critic-${lane} and kickstart ${job}`)
        break
    }
    try {
        mkdirSync(dir, { recursive: true })
        writeFileSync(join(dir, `critic-${lane}`), `${p.number}\n${squad.game}\n`)
        execFileSync(LAUNCHCTL, ['kickstart', `gui/${execFileSync('id', ['-u'], { encoding: 'utf8' }).trim()}/${job}`], { stdio: 'ignore' })
        state[String(p.number)] = { head, at: new Date().toISOString() }
        saveState()
        out(`KICK pr #${p.number} slice #${slice.number} head ${head7} — seat ${lane} kicked for the verdict (wrote critic-${lane}, kickstarted ${job})`)
    } catch (e) {
        out(`KICK pr #${p.number} FAILED (${String(e.message).split('\n')[0].slice(0, 120)}) — retries next tick`)
    }
    break
}
process.exit(0)