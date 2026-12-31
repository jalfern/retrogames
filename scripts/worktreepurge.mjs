// #2279 — a lane's worktree goes away once its work has landed.
//
// The forge/QA lanes open a worktree per issue and re-detach it at
// origin/main after the squash-merge; nothing ever closed them, and 295
// piled up in ~/Dev (the 2026-11-14 hand sweep: 238 clean, every commit
// already on main or pushed). This tool is the automated sweep, in the
// lanebusy shape (#2121): pure decision + thin OS collector + a runner.
//
// A worktree is LANDED (purgeable) when one of these PROVES it:
//   - a DETACHED HEAD that is an ancestor of origin/main — the re-detached
//     post-merge state the law prescribes (`git checkout --detach
//     origin/main`). Branch worktrees never land on ancestry alone: a fresh
//     `worktree add -b forge/<slug> origin/main` is clean, branch-bound and
//     at the tip (#2293 ate a live builder workspace this way minutes after
//     #2279 merged); its proof must be a PR state or a pushed ref;
//   - its branch's GitHub PR is MERGED    (squash-merge rewrites history,
//     so ancestry alone misses these);
//   - its PR was CLOSED unmerged and the branch is pushed (dead decision-
//     work; the hand sweep removed these too).
// Every other state is KEPT, including the ones the law says must never
// be removed — uncommitted work, commits GitHub has never seen, an OPEN
// PR, a detached HEAD somewhere main does not carry, the main checkout
// itself, and a tree with `.mutant-running` at its root (#2047). A lane
// still sitting in the directory (a young opencode/vite process, or a
// `node … --mutate` sweep child, with its cwd inside) also keeps it (#6224):
// the sweep must never pull a workspace out from under a live session.
// So does a tree that is the recorded directory of a session the opencode
// store says is ALIVE — including sessions MOVED into the worktree, whose
// process cwd stays at the launch directory and the witness above cannot
// see (#12788: the warden purge ate slot b's paperboy worktree 26 s after
// its merge, while the session was still mid-wrap).
// And one layer up (#12794): a session that NEVER calls session.move keeps
// directory=$REPO in the store, so after its merge the tree carries NO
// witness at all — the store row points at the main checkout, not the tree.
// The warden now names, per ALIVE slot, the last worktree its session log
// mentions (--lane-home, repeatable) and those trees keep like session
// homes: the log is the witness of the session working the tree RIGHT NOW.
// The caller liveness-gates the list — a dead slot names nothing, so its
// log-named tree stays purgeable (the #2279 pileup fix is not widened).
//
// Removal is `git worktree remove` WITHOUT --force, so git itself has
// the last word on dirt; ignored cruft (node_modules, .vite) does not
// block it, and `--max` caps one run so a single wrong classification can
// never wipe the factory. Default is dry; the warden passes --run.
//
// usage: node scripts/worktreepurge.mjs [--repo <dir>] [--run] [--max N]
//        [--nogh] [--nofetch] [--db <path>] [--lane-home <path>…]
//   --nogh  skip GitHub PR lookups (ancestor/CLOSED-branch rules only —
//           for hermetic runs; unmerged branches then keep conservatively)
//   --db    the opencode store to read session homes from (#12788; default
//           ~/.local/share/opencode/opencode.db — a missing store answers
//           no-witness, exactly the pre-fix behavior)
//   --lane-home  a worktree path named in an ALIVE slot's log (#12794;
//           repeatable, one per slot). The named tree keeps like a session
//           home. The CALLER liveness-gates the list — this tool trusts it.
//
// Output: `PURGE <path> <why>` / `KEEP <path> <why>` lines, then a
// summary `DONE purged=N kept=M cap=N dry=0|1`. Exit 0 always (hygiene
// must never fail a tick); usage errors exit 2.

import { execFileSync } from 'node:child_process'
import { existsSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

// --- pure core ---------------------------------------------------------------
// Facts per worktree (all injected, all deterministic):
// { isMain, mutant, dirty, driven, sessionHomed, laneHomed, ancestor, branch, prState, pushed }
// prState: 'MERGED' | 'OPEN' | 'CLOSED' | null (null = GitHub never heard
// of it, or lookups skipped). Returns { action: 'purge'|'keep', why }.
export function purgeVerdict(wt) {
    if (wt.isMain) return { action: 'keep', why: 'main checkout' }
    if (wt.mutant) return { action: 'keep', why: 'mutant run live (#2047)' }
    if (wt.dirty) return { action: 'keep', why: 'uncommitted work' }
    if (wt.driven) return { action: 'keep', why: 'lane process inside' }
    if (wt.sessionHomed) return { action: 'keep', why: 'live session home (#12788)' }
    if (wt.laneHomed) return { action: 'keep', why: 'lane home named in live slot log (#12794)' }
    if (wt.branch && wt.prState === 'OPEN') return { action: 'keep', why: 'PR open' }
    // Ancestry proves landing only for a DETACHED worktree (#2293): a fresh
    // `add -b <slug> origin/main` lane worktree is clean, at the tip, and has
    // no PR yet — mid-build, not landed. A branch worktree must prove landing
    // through GitHub (MERGED / CLOSED+pushed) or its pushed ref below.
    if (wt.ancestor && !wt.branch) return { action: 'purge', why: 'detached HEAD on origin/main' }
    if (wt.branch && wt.prState === 'MERGED') return { action: 'purge', why: `PR merged (${wt.branch})` }
    if (wt.branch && wt.prState === 'CLOSED' && wt.pushed) {
        return { action: 'purge', why: `PR closed unmerged, pushed (${wt.branch})` }
    }
    if (wt.branch && !wt.pushed) return { action: 'keep', why: 'unpushed commits' }
    if (wt.branch) return { action: 'keep', why: 'pushed, unmerged' }
    return { action: 'keep', why: 'detached off main' }
}

// --- collector (thin, OS-shaped) ---------------------------------------------
// Cap for the live-lane witness: a session runs at most 4 h; add slack.
// Older witnesses are leftovers, not lanes.
const DRIVEN_CAP_SEC = 5.5 * 3600

const git = (repo, ...args) => {
    try {
        return execFileSync('git', ['-C', repo, ...args],
            { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    } catch {
        return null
    }
}

// Young opencode/vite processes, plus any `node … mutate` process → [{ cwd, age }].
// #6224: a bare `--mutate` sweep (grindcheck nightly, ws2/ws3/sweep/watch/kart
// copies) runs children whose cwd is the worktree — a running child IS proof
// the lane is in flight, and the pre-#6224 witness list (opencode|vite only)
// was blind to them, so the warden purge ate in-flight sweep worktrees and
// every dead child counted as a false SURVIVOR (phantom red main). Any
// failure is simply an empty witness list: a probe that cannot see adds no
// keeps, but deletion still requires the positive landed proof from the
// git/gh facts.
export function liveCwds() {
    const out = []
    let pids = []
    for (const pat of ['opencode', 'vite', 'node.*mutate']) {
        try {
            const o = execFileSync('pgrep', ['-f', pat], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] })
            pids.push(...o.split('\n').map((s) => Number(s.trim())).filter((p) => p > 0))
        } catch { /* none */ }
    }
    for (const pid of [...new Set(pids)].slice(0, 40)) {
        let cwd = null
        let started = NaN
        try {
            const f = execFileSync('lsof', ['-a', '-d', 'cwd', '-p', String(pid), '-Fn'],
                { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] })
            cwd = f.split('\n').filter((l) => l.startsWith('n')).map((l) => l.slice(1))[0] || null
            const st = execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)],
                { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
            started = Date.parse(st)
        } catch { continue }
        if (cwd) out.push({ pid, cwd, age: Number.isFinite(started) ? Date.now() / 1000 - started / 1000 : 0 })
    }
    return out.filter((w) => w.age <= DRIVEN_CAP_SEC)
}

// #12788 — the SESSION-HOME witness: the harness's own registry of where
// every session lives. The opencode store (~/.local/share/opencode/opencode.db,
// session_v2.directory) records each session's working directory — including
// sessions MOVED into a worktree (session.move does not change the process
// cwd, so liveCwds()'s pgrep/lsof witness cannot see them: the 2026-12-30
// incident purged slot b's paperboy worktree 26 s after its merge, mid-wrap,
// because the detached-at-origin/main rest state IS the purge's cleanest
// landed proof and the only witness between it and a live session was blind
// to moved sessions). Caps mirror the witnesses they join: the 5.5 h outer
// age bound is DRIVEN_CAP_SEC's, the 20-min activity patience is
// sessionlive's DEFAULT_ACTIVITY_CAP_MIN (#12105/#7903/#8724).
const SESSION_CAP_MIN = DRIVEN_CAP_SEC / 60  // 330 — a session older is dead for keeping
const SESSION_ACT_CAP_MIN = 20               // recent-activity patience (#12105's shape)

// Pure decision — the same facts sessionVerdict (#12105) reads, kept INLINE
// because the warden extracts THIS file alone ($LOG_DIR/worktreepurge.mjs,
// the keysync shape): a lib/ import would break the tick's extraction.
// Archived, stale, or idle-past-patience rows are NOT a home; mid-turn,
// pending-job and recent-activity rows are.
// sig: { archived, busy, pendingJobs, activityAgeMin, ageMin }
export function sessionHomeVerdict(sig) {
    if (!sig) return false
    if (sig.archived) return false
    if (sig.ageMin != null && sig.ageMin > SESSION_CAP_MIN) return false
    if (sig.busy) return true
    if ((sig.pendingJobs ?? 0) > 0) return true
    const a = sig.activityAgeMin
    if (a == null || a < 0) return false // unreadable (fail-open) or clock-skew garbage
    return a <= SESSION_ACT_CAP_MIN
}

// The collector: rows the store says are ALIVE homes, [{ id, directory }].
// Read-only sqlite3 — depth.mjs/sessionlive.mjs's pattern (ro URI first,
// plain path as fallback). ANY failure (no CLI, no store, malformed rows)
// answers []: a probe that cannot see adds no keeps, and deletion still
// requires the positive landed proof from the git/gh facts. db/query
// injectable for the check (sessionLive's shape).
export function sessionHomes({ db, query, nowMs = Date.now() } = {}) {
    const dbPath = db || join(homedir(), '.local/share/opencode/opencode.db')
    const loMs = Math.trunc(nowMs - SESSION_CAP_MIN * 60000)
    const sql = `SELECT s.id, s.directory, s.time_created, s.time_updated, s.time_archived,
        (s.time_idle IS NULL) AS busy,
        (SELECT count(*) FROM job j WHERE j.session_id = s.id AND j.status = 'running') AS pending
      FROM session_v2 s
      WHERE s.directory IS NOT NULL AND s.directory != ''
        AND (s.time_idle IS NULL OR s.time_updated >= ${loMs})`
    let rows
    try {
        if (query) {
            rows = query({ loMs })
        } else {
            if (!existsSync(dbPath)) return []
            rows = null
            for (const target of [`file:${dbPath}?mode=ro`, dbPath]) {
                try {
                    const out = execFileSync('sqlite3', ['-json', target, sql],
                        { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'ignore'] })
                    rows = JSON.parse(out || '[]')
                    break
                } catch { /* next spelling / no store: no witness */ }
            }
            if (rows == null) return []
        }
    } catch { return [] }
    if (!Array.isArray(rows)) return []
    // APFS skew, the slotlive/sessionlive shape: a write this instant can age
    // negative (clamped); skew beyond a minute is garbage the verdict rejects.
    const clampNeg = (ms) => {
        if (!Number.isFinite(ms)) return null
        const min = (nowMs - ms) / 60000
        return min < 0 && min >= -1 ? 0 : min
    }
    return rows
        .filter((r) => r && typeof r.directory === 'string' && r.directory !== '')
        .filter((r) => sessionHomeVerdict({
            archived: r.time_archived != null,
            busy: r.busy === true || r.busy === 1,
            pendingJobs: Number(r.pending) || 0,
            activityAgeMin: clampNeg(r.time_updated),
            ageMin: clampNeg(r.time_created),
        }))
        .map((r) => ({ id: r.id, directory: r.directory }))
}

// Pure geometry: is any home inside the worktree — the path itself or a
// subdirectory (a session moved to src/ still lives IN the tree)? Both forms
// of each side are compared (raw and realpath): the store records the
// directory as moved, git prints the worktree as added — either may carry
// the symlinked spelling (/tmp vs /private/tmp). realWt: the worktree's
// realpath when readable.
export function isHomed(homes, wPath, realWt = null) {
    const inside = (d, p) => d === p || d.startsWith(p + '/')
    return homes.some((h) => {
        const dirs = [h.directory]
        if (h.real != null && h.real !== h.directory) dirs.push(h.real)
        return dirs.some((d) => inside(d, wPath) || (realWt != null && realWt !== wPath && inside(d, realWt)))
    })
}

// recent PRs: Map<headRef, 'MERGED'|'OPEN'|'CLOSED'>, ours only.
function prStates(repoSlug) {
    const m = new Map()
    try {
        const o = execFileSync('gh', ['api',
            `repos/${repoSlug}/pulls?state=all&per_page=100&sort=updated&direction=desc`,
            '--jq', '[.[] | {ref: .head.ref, st: (if .merged then "MERGED" else .state end), repo: .head.repo.full_name}]'],
            { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'ignore'] })
        for (const p of JSON.parse(o)) {
            if (p.repo === repoSlug && !m.has(p.ref)) m.set(p.ref, p.st)
        }
    } catch { /* offline or gh missing: everything keeps (null) */ }
    return m
}

export function collectWorktrees(opts) {
    const { repo, nogh, nofetch, db, laneHomes = [] } = opts
    const mainPath = git(repo, 'rev-parse', '--show-toplevel')
    if (!mainPath) throw new Error(`not a git repo: ${repo}`)
    git(repo, 'worktree', 'prune')
    if (!nofetch) git(repo, 'fetch', '--prune', 'origin')
    const originSha = git(repo, 'rev-parse', 'origin/main')
    const porcelain = git(repo, 'worktree', 'list', '--porcelain') || ''
    const prs = nogh ? new Map() : prStates(repoSlugOf(repo))
    const cwds = liveCwds()
    // #12788: the session-home witness. Homes carry both path spellings
    // (realpath best-effort — a session moved through a symlinked path keeps
    // its workspace when git prints the other spelling).
    const homes = sessionHomes({ db }).map((h) => {
        let real = null
        try { real = realpathSync(h.directory) } catch { /* best effort */ }
        return { ...h, real }
    })
    // #12794: lane homes — worktree paths the warden lifted from the logs of
    // ALIVE slots (repeatable --lane-home). Same isHomed geometry as session
    // homes: the log may name the tree or any path inside it, in either path
    // spelling. Empty list (old warden, dead slot) = no witness, pre-fix
    // behavior.
    const laneH = laneHomes.map((p) => {
        let real = null
        try { real = realpathSync(p) } catch { /* best effort */ }
        return { directory: p, real }
    })
    const wts = []
    let cur = null
    for (const line of porcelain.split('\n')) {
        if (line.startsWith('worktree ')) {
            if (cur) wts.push(cur)
            cur = { path: line.slice(9), head: null, branch: null, bare: false, detached: false }
        } else if (cur && line.startsWith('HEAD ')) cur.head = line.slice(5)
        else if (cur && line.startsWith('branch ')) cur.branch = line.slice(7).replace('refs/heads/', '')
        else if (cur && line === 'detached') cur.detached = true
        else if (cur && line === 'bare') cur.bare = true
    }
    if (cur) wts.push(cur)
    return wts.filter((w) => !w.bare && w.head).map((w) => {
        const ancestor = originSha
            ? git(repo, 'merge-base', '--is-ancestor', w.head, 'origin/main') !== null
            : false
        const pushed = w.branch
            ? git(repo, 'rev-parse', `origin/${w.branch}`) === w.head
            : false
        let realWt = null
        try { realWt = realpathSync(w.path) } catch { /* unreadable: raw match only */ }
        return {
            ...w,
            isMain: w.path === mainPath,
            mutant: existsSync(`${w.path}/.mutant-running`),
            // null = git refused to answer (bad path): keep conservatively.
            // Empty string = CLEAN; a falsy check here reads every clean
            // tree as dirty (caught by the first live dry run, #2279).
            dirty: (() => { const st = git(w.path, 'status', '--porcelain'); return st === null || st !== '' })(),
            driven: cwds.some((c) => c.cwd === w.path || c.cwd.startsWith(w.path + '/')),
            sessionHomed: isHomed(homes, w.path, realWt),
            laneHomed: isHomed(laneH, w.path, realWt),
            ancestor,
            pushed,
            prState: w.branch ? prs.get(w.branch) ?? null : null,
        }
    })
}

function repoSlugOf(repo) {
    try {
        const url = execFileSync('git', ['-C', repo, 'remote', 'get-url', 'origin'],
            { encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
        const m = url.match(/github\.com[:/]([^/]+\/[^/.]+)(\.git)?$/)
        return m ? m[1] : 'jalfern/retrogames'
    } catch {
        return 'jalfern/retrogames'
    }
}

// --- runner ------------------------------------------------------------------
export function run(argv = []) {
    const has = (f) => argv.includes(f)
    const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] ? argv[i + 1] : d }
    const repo = val('--repo', process.cwd())
    const dry = !has('--run')
    const max = Math.max(0, Number(val('--max', 6)) || 0)
    const db = val('--db', undefined)
    // #12794: repeatable — one --lane-home per ALIVE slot's last log-named tree.
    const laneHomes = []
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--lane-home' && argv[i + 1]) laneHomes.push(argv[i + 1])
    }
    let wts
    try {
        wts = collectWorktrees({ repo, nogh: has('--nogh'), nofetch: has('--nofetch'), db, laneHomes })
    } catch (e) {
        console.log(`ABORT ${e.message}`)
        return { purged: 0, kept: 0, aborted: true }
    }
    let purged = 0
    let kept = 0
    for (const w of wts) {
        if (w.path === process.cwd()) w.driven = true // never saw off the branch you sit on
        const v = purgeVerdict(w)
        if (v.action === 'purge' && purged >= max) {
            console.log(`KEEP ${w.path} over cap`)
            kept += 1
            continue
        }
        if (v.action !== 'purge') {
            console.log(`KEEP ${w.path} ${v.why}`)
            kept += 1
            continue
        }
        if (dry) {
            console.log(`DRY PURGE ${w.path} ${v.why}`)
            purged += 1
            continue
        }
        try {
            execFileSync('git', ['-C', repo, 'worktree', 'remove', w.path],
                { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] })
            console.log(`PURGE ${w.path} ${v.why}`)
            purged += 1
        } catch (e) {
            const hint = String((e && e.stderr) || e).split('\n').filter(Boolean).pop() || ''
            console.log(`KEEP ${w.path} git refused: ${hint.slice(0, 120)}`)
            kept += 1
        }
    }
    console.log(`DONE purged=${purged} kept=${kept} cap=${max} dry=${dry ? 1 : 0}`)
    return { purged, kept }
}

if (process.argv[1] && process.argv[1].endsWith('worktreepurge.mjs')) {
    const a = process.argv.slice(2)
    if (a.includes('--help')) {
        console.log('usage: node scripts/worktreepurge.mjs [--repo <dir>] [--run] [--max N] [--nogh] [--nofetch] [--db <path>] [--lane-home <path>…]')
        process.exit(0)
    }
    run(a)
}
