#!/usr/bin/env node
// capwatch — the builder sessions' HARD CAP (#8423).
//
//   node scripts/lib/capwatch.mjs run --pid N --slot e --log F --cap 180
//       [--warn-at MIN] [--poll SEC] [--state-dir DIR] [--slug REPO] [--gh BIN]
//   node scripts/lib/capwatch.mjs overcap --etime "07:40:12" --cap 180 [--pid N]
//
// "Time-box yourself to 3 hours" is only a sentence: the model has no clock,
// and on 2026-12-17 slot a ran 7 h 40 min on #8253 holding its item because
// nothing could stop it (#8423). The QA lanes have had a real watchdog since
// 2026-10-14 (QA_CAP_MIN, forge-qa.sh); this is the builder half, same shape:
//
//   warn — at cap−15 min (immediately for short caps), one line in the
//          session's own log plus <state-dir>/capwarn-<slot> for `forge
//          status`. The warning reaches the factory's witnesses, not the
//          model's context — a loop stuck for hours will not read a file it
//          was never told to watch; the cap itself is the enforcement.
//   cap  — at the cap: save the session's worktree (commit + push — the QA
//          watchdog's save-first rule: the model cannot be trusted to have
//          pushed), RELEASE the claim the session made (a `claim dead`
//          comment — the unified namespace's explicit release — plus the
//          `building` label off, so the item is back in the pool at once),
//          then end the session. Fail-open everywhere: a missing worktree, a
//          dead gh or a `--mutant`-frozen tree each skip their step with a
//          log line and never block the kill. A session that ended on its own
//          is never capped (the liveness check runs before the cap check).
//
// overcap is the pure read `forge status` uses: ps etime -> minutes, and the
// plain-words flag for a builder session past the cap (the watchdog should
// have ended it — say so, and name the pid to end by hand).
//
// Proven by `npm run forgecapcheck` (sandboxed: fake gh, throwaway git
// repos, a `sleep` stand-in — no network, no real issue, no real session).

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, appendFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const sub = args[0]
const flag = (name, dflt) => {
    const i = args.indexOf(`--${name}`)
    return i !== -1 && args[i + 1] !== undefined ? args[i + 1] : dflt
}

// ps -o etime= -> "[[DD-]hh:]mm:ss" -> minutes (fractional). null = unparseable.
export function etimeMinutes(s) {
    const t = String(s ?? '').trim()
    if (!/^\d+(-\d+)?(:\d{1,2}){1,2}$/.test(t)) return null
    let days = 0
    let rest = t
    if (t.includes('-')) {
        const [d, r] = t.split('-')
        days = Number(d)
        rest = r
    }
    const parts = rest.split(':').map(Number)
    let h = 0, m = 0, sec = 0
    if (parts.length === 3) [h, m, sec] = parts
    else [m, sec] = parts
    return days * 1440 + h * 60 + m + sec / 60
}

if (sub === 'overcap') {
    const mins = etimeMinutes(flag('etime'))
    const cap = Number(flag('cap'))
    if (mins === null || !Number.isFinite(cap) || cap < 0) {
        console.error('capwatch overcap: need a parseable --etime and a --cap >= 0')
        process.exit(2)
    }
    if (mins >= cap) {
        const pid = flag('pid')
        console.log(`OVER CAP: ${Math.floor(mins)} min up — past the ${cap}-minute hard cap; the watchdog should have ended it — end it by hand (kill ${pid || 'the pid'}) and read /tmp/forge`)
    }
    process.exit(0)
}

if (sub !== 'run') {
    console.error('usage: capwatch.mjs run --pid N --slot X --log F --cap MIN [--warn-at MIN] [--poll SEC] [--state-dir DIR] [--slug REPO] [--gh BIN]')
    console.error('       capwatch.mjs overcap --etime "[[DD-]hh:]mm:ss" --cap MIN [--pid N]')
    process.exit(2)
}

const pid = Number(flag('pid'))
const slot = flag('slot', '?')
const logPath = flag('log', '')
const capMin = Number(flag('cap'))
if (!Number.isInteger(pid) || pid <= 0 || !logPath || !Number.isFinite(capMin) || capMin <= 0) {
    console.error('capwatch run: need --pid N --slot X --log F --cap MIN (minutes, > 0)')
    process.exit(2)
}
const capMs = capMin * 60_000
const warnMin = flag('warn-at') !== undefined ? Number(flag('warn-at')) : (capMin > 15 ? capMin - 15 : 0)
const warnMs = Math.max(0, warnMin) * 60_000
const pollMs = Math.max(1, Number(flag('poll', 15))) * 1000
const stateDir = flag('state-dir', '/tmp/forge')
const slug = flag('slug', 'jalfern/retrogames')
const ghBin = flag('gh', 'gh')
const capwarn = join(stateDir, `capwarn-${slot}`)
const t0 = Date.now()
// The worktree matcher anchors on HOME the way forge-qa.sh's save_checkpoint
// anchors on $HOME — forge.sh exports the real HOME, the check overrides it.
const home = (process.env.HOME || homedir()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const WT_RE = new RegExp(`${home}/Dev/(forge-worktrees/)?retrogames-forge-[^/\\s"']*`, 'g')
let warned = false

const stamp = () => new Date().toISOString()
const log = (line) => {
    try { appendFileSync(logPath, `${stamp()} capwatch: ${line}\n`) } catch { /* the log is a witness, never a dependency */ }
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms))
const alive = () => {
    try { process.kill(pid, 0); return true } catch (e) { return e.code !== 'ESRCH' }
}
const gh = (argv) => {
    try {
        const r = spawnSync(ghBin, argv, { encoding: 'utf8', timeout: 30_000 })
        return r.error || r.status !== 0 ? null : r.stdout
    } catch { return null }
}
const git = (cwd, argv) => {
    try {
        const r = spawnSync('git', ['-C', cwd, ...argv], { encoding: 'utf8', timeout: 120_000 })
        return r.error ? null : { status: r.status, out: r.stdout ?? '' }
    } catch { return null }
}
const clearWarn = () => { try { rmSync(capwarn, { force: true }) } catch { /* best effort */ } }

const warn = () => {
    const deadline = new Date(t0 + capMs).toISOString()
    log(`HARD CAP WARN: slot ${slot} session pid ${pid} is into a ${capMin}-minute hard cap — the cap ends it at ${deadline}; checkpoint, push and wrap up now`)
    try {
        writeFileSync(capwarn, `slot=${slot}\npid=${pid}\ncap=${capMin}\nwarned=${stamp()}\ndeadline=${deadline}\n`)
    } catch { /* the file is the status read; the log line is the witness */ }
}

// Save-first, the QA watchdog's rule: the model cannot be trusted to have
// pushed. Returns {note} describing what happened to the work, or null when
// the session never named a forge worktree. Never throws.
const saveWorktree = () => {
    let logText = ''
    try { logText = readFileSync(logPath, 'utf8') } catch { return null }
    const hits = logText.match(WT_RE) || []
    const wt = hits.length ? hits[hits.length - 1] : null
    if (!wt || !existsSync(wt)) {
        log('no forge worktree named in the session log — nothing to save')
        return null
    }
    // #2047: a --mutant run freezes the worktree and plant() rewrites tracked
    // files in place — committing here would ship mutant text to main.
    if (existsSync(join(wt, '.mutant-running'))) {
        log(`${wt} is frozen by a --mutant run (.mutant-running) — not committing (#2047)`)
        return { note: 'its worktree is frozen by a --mutant run — not committed (#2047)' }
    }
    const br = git(wt, ['branch', '--show-current'])
    const branch = br && br.status === 0 ? br.out.trim() : ''
    if (!branch.startsWith('forge/')) {
        log(`${wt} is on '${branch || '?'}', not a forge/ branch — not saving`)
        return { note: `its worktree is on '${branch || '?'}', not a forge/ branch — not saved` }
    }
    const st = git(wt, ['status', '--porcelain'])
    if (!st || st.status !== 0 || !st.out.trim()) {
        log(`${wt} is clean — everything is already pushed`)
        return { note: 'its worktree is clean — everything is already pushed', branch }
    }
    git(wt, ['add', '-A'])
    git(wt, ['commit', '-qm', `FORGE (${slot}): WIP checkpoint at the ${capMin}-minute hard cap`])
    const push = git(wt, ['push', '-q', '-u', 'origin', 'HEAD'])
    if (push && push.status === 0) {
        log(`saved ${wt} to ${branch}`)
        return { note: `its worktree is pushed to ${branch} (unverified WIP)`, branch }
    }
    log(`push of ${branch} failed — the commit stays local`)
    return { note: `its worktree commit is local — the push failed`, branch }
}

// Release ONLY what this session claimed: the issue's newest lane-namespace
// comment must be this slot's (another lane's item is never touched), must
// not already be a release, and its `claimed` comment must postdate the
// session start (capwatch starts with the session). The `claim dead` shape is
// the unified namespace's explicit release (#7173/#1234): the item is free
// for any lane at once, and the `building` label comes off with it.
const releaseClaim = (saved) => {
    const list = gh(['api', `repos/${slug}/issues?state=open&labels=building&per_page=50`])
    if (list === null) { log('gh did not answer — the claim could not be released'); return }
    let nums = []
    try { nums = (JSON.parse(list) || []).map((i) => i?.number).filter((n) => Number.isInteger(n)) }
    catch { nums = (list.match(/\d+/g) || []).map(Number) }
    const laneOf = (b) => (String(b).match(/^(?:QA|FORGE) \(([a-z0-9-]+)\)/) || [])[1]
    for (const n of nums) {
        const raw = gh(['api', `repos/${slug}/issues/${n}/comments?per_page=100`])
        if (raw === null) continue
        let comments = []
        try { comments = JSON.parse(raw) || [] } catch { continue }
        const ns = comments.filter((c) => /^(QA|FORGE) \([a-z0-9-]+\):/.test(c?.body || ''))
        const latest = ns[ns.length - 1]
        if (!latest || laneOf(latest.body) !== slot) continue
        if (/^(QA|FORGE) \([a-z0-9-]+\): (yielding|claim dead|waiting on Jon)/.test(latest.body)) continue
        const claims = ns.filter((c) => /\): claimed/.test(c?.body || ''))
        const lastClaim = claims[claims.length - 1]
        if (!lastClaim || laneOf(lastClaim.body) !== slot) continue
        const claimAt = Date.parse(lastClaim.created_at || '')
        if (!Number.isFinite(claimAt) || claimAt < t0 - 120_000) continue
        const note = saved ? saved.note : 'no forge worktree was found in the session log'
        const body = `FORGE (${slot}): claim dead — the ${capMin}-minute hard cap stopped the session; ${note}. Any lane may resume it.`
        if (gh(['api', `repos/${slug}/issues/${n}/comments`, '-f', `body=${body}`]) === null) {
            log(`could not post the release comment on #${n}`)
            continue
        }
        gh(['api', '-X', 'DELETE', `repos/${slug}/issues/${n}/labels/building`])
        log(`released #${n} (${slot}'s claim) — the item is back in the pool`)
    }
}

clearWarn() // a stale warning from a killed predecessor must not read as live
log(`watching pid ${pid} — hard cap ${capMin}m, warn at ${Math.round(warnMs / 60_000)}m`)
for (;;) {
    if (!alive()) { clearWarn(); process.exit(0) } // ended on its own: never capped
    const up = Date.now() - t0
    if (up >= capMs) {
        log(`HARD CAP ${capMin}m: saving, then stopping the session`)
        const saved = saveWorktree()
        releaseClaim(saved)
        // #13036: the cap ENDS the lane by decree — stamp the done-marker so
        // the warden's kick path reads the exit tail as provable death (the
        // kill exits nonzero anyway; the stamp makes the decree explicit and
        // covers an ambiguous client exit). Fail-open: never blocks the cap.
        try {
            const dir = logPath && logPath.includes('/') ? logPath.slice(0, logPath.lastIndexOf('/')) : '/tmp/forge'
            writeFileSync(join(dir, `sessiondone-${slot}`), `${Math.floor(Date.now() / 1000)} ${slot}\n`)
        } catch { /* the stamp never blocks the cap */ }
        try { process.kill(pid) } catch { /* already gone */ }
        log(`HARD CAP: session ${pid} stopped`)
        clearWarn()
        process.exit(0)
    }
    if (!warned && up >= warnMs) { warn(); warned = true }
    await nap(pollMs)
}