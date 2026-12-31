// #2279 — proof for the worktree purge sweep (scripts/worktreepurge.mjs).
//
// Three layers (+ one regression mutant):
//   A. Unit table — every rule of the pure core `purgeVerdict`, facts
//      injected (the PR-state rules are GitHub-only, pinned here so CI
//      covers them hermetically).
//   B. Sandbox integration — a real git repo on a file:// origin with six
//      worktrees in the states the board actually piles up: detached at
//      main (merged & re-detached), fully merged branch, dirty, pushed-
//      unmerged, detached off main, a fresh lane worktree at the tip
//      (#2293 — must KEEP), plus the cap. The tool runs with
//      --run; removals and keeps are asserted on the filesystem, and the
//      rerun must be idempotent.
//   C. Mutant self-proof — the dirty-guard regexed out of a copy: the
//      mutant must ATTEMPT the dirty worktree (git itself refuses — the
//      named KEEP of layer B is gone). Restored copy must name it again.
//      Load-bearing rule proven; no --force exists in the tool, so the
//      mutant can only prove the attempt, which is the honest extent.
//   D. #2293 regression mutant — the detached-gate reverted: the fresh
//      lane worktree purges (git does not refuse a clean tree), proving
//      the `&& !wt.branch` gate load-bearing by loss.
//   E. #6224 regression — a live `node … --mutate` sweep child (cwd inside
//      a directory) must be witnessed by liveCwds(), and grindcheck's bare
//      sweep must self-stamp `.mutant-running` for the run's whole life.
//   F. #12788 session-home witness — the incident's shape replayed
//      hermetically: a landed (detached-at-origin/main) worktree that is
//      the recorded directory of a LIVE session (mid-turn; session.move
//      does not change the process cwd, so liveCwds cannot see it) must
//      KEEP against a fake opencode store, while a STALE busy session
//      (created past the 5.5 h bound) must NOT keep its tree — the
//      witness expires. Needs the sqlite3 CLI (skip-green without it,
//      the watchrespawncheck precedent).
//   G. #12788 regression mutant — the session-home keep rule regexed out
//      of a copy: the live session's home purges (the incident reproduced,
//      load-bearing by loss).
//   H. #12794 lane-home witness — the never-moved shape replayed
//      hermetically: a session that never calls session.move keeps
//      directory=$REPO in the store, so its merged tree carries NO witness;
//      the warden names it from the ALIVE slot's log (--lane-home). The
//      named tree must KEEP against the landed proof (passed in the
//      symlinked spelling — git prints the resolved one, so the realpath
//      fallback is proven too), while an unnamed twin still purges; the
//      regression mutant regexes the keep rule out and reproduces the
//      incident (the named tree purges anyway).
// Plus the offline half of F: sessionHomeVerdict's table, sessionHomes
// against injected store rows (fail-open), isHomed's geometry.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { purgeVerdict, liveCwds, sessionHomeVerdict, sessionHomes, isHomed } from './worktreepurge.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const RUNNER = resolve(HERE, 'worktreepurge.mjs')

let pass = 0
let fail = 0
const ok = (cond, name, extra = '') => {
    if (cond) { pass += 1; console.log(`PASS ${name}`) }
    else { fail += 1; console.log(`FAIL ${name}${extra ? ` — ${extra}` : ''}`) }
}

// ---- A. unit table ----------------------------------------------------------
const base = {
    isMain: false, mutant: false, dirty: false, driven: false, sessionHomed: false, laneHomed: false,
    ancestor: false, branch: null, prState: null, pushed: false,
}
const U = [
    ['main checkout never dies', { ...base, isMain: true, ancestor: true }, 'keep', 'main checkout'],
    ['mutant marker freezes (#2047)', { ...base, mutant: true, ancestor: true }, 'keep', 'mutant run live'],
    ['dirty is never removed', { ...base, dirty: true, ancestor: true }, 'keep', 'uncommitted work'],
    ['live lane keeps it', { ...base, driven: true, ancestor: true }, 'keep', 'lane process inside'],
    // #12788 — the incident's shape: clean, landed (detached at origin/main —
    // the after-merge rest state the purge reads as its cleanest proof), and
    // the recorded directory of a LIVE session (moved in: its process cwd is
    // elsewhere, so the driven witness cannot see it).
    ['live session home keeps the landed tree (#12788)', { ...base, ancestor: true, sessionHomed: true }, 'keep', 'live session home'],
    ['session home outranks the PR-merged proof (#12788)', { ...base, branch: 'forge/y', pushed: true, prState: 'MERGED', sessionHomed: true }, 'keep', 'live session home'],
    // #12794 — the never-moved shape: the store row points at $REPO, the
    // tree carries no witness at all; the warden names it from the ALIVE
    // slot's session log (--lane-home).
    ['lane-home-named tree keeps the landed tree (#12794)', { ...base, ancestor: true, laneHomed: true }, 'keep', 'lane home named in live slot log'],
    ['lane home outranks the PR-merged proof (#12794)', { ...base, branch: 'forge/y', pushed: true, prState: 'MERGED', laneHomed: true }, 'keep', 'lane home named'],
    ['open PR keeps it', { ...base, branch: 'forge/x', pushed: true, prState: 'OPEN' }, 'keep', 'PR open'],
    ['detached at main lands', { ...base, ancestor: true }, 'purge', 'HEAD on origin/main'],
    ['squash-merged branch lands (PR MERGED, rewritten)', { ...base, branch: 'forge/y', pushed: true, prState: 'MERGED' }, 'purge', 'PR merged'],
    ['closed-unmerged pushed lands', { ...base, branch: 'forge/z', pushed: true, prState: 'CLOSED' }, 'purge', 'PR closed unmerged'],
    ['closed-unmerged NOT pushed keeps', { ...base, branch: 'forge/w', prState: 'CLOSED' }, 'keep', 'unpushed commits'],
    ['unpushed branch keeps', { ...base, branch: 'forge/v' }, 'keep', 'unpushed commits'],
    ['pushed unmerged, PR unknown, keeps', { ...base, branch: 'forge/u', pushed: true }, 'keep', 'pushed, unmerged'],
    ['detached off main keeps', { ...base }, 'keep', 'detached off main'],
    ['OPEN outranks landed-proof (live PR reopened)', { ...base, ancestor: true, branch: 'forge/t', pushed: true, prState: 'OPEN' }, 'keep', 'PR open'],
    // #2293 — ancestry alone never lands a BRANCH worktree: the exact shape of
    // a fresh `worktree add -b forge/<slug> origin/main` ate a live workspace.
    ['fresh lane worktree at tip keeps (#2293)', { ...base, ancestor: true, branch: 'forge/new' }, 'keep', 'unpushed commits'],
    ['branch at tip, pushed, no PR keeps (#2293)', { ...base, ancestor: true, branch: 'forge/new', pushed: true }, 'keep', 'pushed, unmerged'],
    ['detached@tip still lands (#2293 keeps the sweep working)', { ...base, ancestor: true, branch: null }, 'purge', 'detached HEAD on origin/main'],
]
for (const [name, facts, action, why] of U) {
    const v = purgeVerdict(facts)
    ok(v.action === action && v.why.includes(why), `unit: ${name}`, `got ${v.action} "${v.why}"`)
}

// ---- A2. #12788 offline: the session-home verdict + collector + geometry -----
// sessionHomeVerdict mirrors sessionlive's decision shape (#12105) — the
// warden extracts worktreepurge.mjs alone, so the verdict is inlined there
// and pinned here instead of importing the lib.
{
    const MIN = 60000
    const now = Date.now()
    const SV = [
        ['mid-turn is a home', { archived: false, busy: true, pendingJobs: 0, activityAgeMin: 90, ageMin: 30 }, true],
        ['a pending job is a home (#12105 shape)', { archived: false, busy: false, pendingJobs: 1, activityAgeMin: 90, ageMin: 30 }, true],
        ['recent activity is a home', { archived: false, busy: false, pendingJobs: 0, activityAgeMin: 5, ageMin: 30 }, true],
        ['activity past patience is not', { archived: false, busy: false, pendingJobs: 0, activityAgeMin: 21, ageMin: 30 }, false],
        ['archived is never a home, even mid-turn', { archived: true, busy: true, pendingJobs: 1, activityAgeMin: 0, ageMin: 30 }, false],
        ['stale is never a home, even busy', { archived: false, busy: true, pendingJobs: 1, activityAgeMin: 0, ageMin: 331 }, false],
        ['the stale boundary is inclusive (5.5 h = DRIVEN_CAP_SEC)', { archived: false, busy: true, pendingJobs: 0, activityAgeMin: 0, ageMin: 330 }, true],
        ['idle past patience, no jobs, is not', { archived: false, busy: false, pendingJobs: 0, activityAgeMin: 90, ageMin: 30 }, false],
        ['unreadable activity is not (fail-open)', { archived: false, busy: false, pendingJobs: 0, activityAgeMin: null, ageMin: 30 }, false],
        ['no signal is not', null, false],
    ]
    for (const [name, sig, want] of SV) {
        ok(sessionHomeVerdict(sig) === want, `verdict: ${name}`, `got ${sessionHomeVerdict(sig)}`)
    }
    // The collector against injected rows (the SQL shape: busy is 1/0 from
    // `(time_idle IS NULL)`, pending from the job subquery).
    const row = (over = {}) => ({
        id: 'ses_test', directory: '/tmp/wt/homed', time_created: now - 30 * MIN,
        time_updated: now - 1 * MIN, time_archived: null, busy: 1, pending: 0, ...over,
    })
    const homesOf = (rows) => sessionHomes({ query: () => rows })
    ok(homesOf([row()]).length === 1, 'collector: a mid-turn home is returned')
    ok(homesOf([row({ busy: 0, pending: 1, time_updated: now - 5 * MIN })]).length === 1,
        'collector: a pending-job home is returned')
    ok(homesOf([row({ time_archived: now })]).length === 0, 'collector: an archived home is not')
    ok(homesOf([row({ time_created: now - 600 * MIN, time_updated: now - 595 * MIN })]).length === 0,
        'collector: a stale busy home (past the 5.5 h bound) is not — the verdict, not the SQL filter')
    ok(homesOf([row({ busy: 0, time_updated: now - 90 * MIN })]).length === 0,
        'collector: an idle-past-patience home is not')
    ok(sessionHomes({ query: () => { throw new Error('no sqlite3') } }).length === 0,
        'collector: a broken store answers no homes (fail-open)')
    ok(sessionHomes({ query: () => 'not-an-array' }).length === 0, 'collector: malformed rows answer no homes')
    // Geometry: exact, containment, subdirectory, realpath spelling, no match.
    const h = [{ id: 'a', directory: '/wt/tree', real: '/real/tree' }, { id: 'b', directory: '/wt/other', real: null }]
    ok(isHomed(h, '/wt/tree') === true, 'geometry: exact home matches')
    ok(isHomed(h, '/wt') === true, 'geometry: a home inside the worktree keeps it (containment, the driven shape)')
    ok(isHomed([{ id: 'd', directory: '/elsewhere' }], '/wt/tree') === false, 'geometry: a home outside the tree does not match')
    ok(isHomed([{ id: 'c', directory: '/wt/tree/src/games' }], '/wt/tree') === true, 'geometry: a subdirectory home matches the tree')
    ok(isHomed(h, '/link/tree', '/real/tree') === true, 'geometry: the realpath spelling matches the symlinked worktree path')
    ok(isHomed(h, '/wt/nowhere') === false, 'geometry: an unhomeed tree does not match')
}

// ---- B + C. sandbox ----------------------------------------------------------
const sh = (dir, args, opt = {}) =>
    execFileSync('git', args[0] === '-C' ? args : ['-C', dir, ...args],
        { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'], ...opt })
const commit = (dir, msg) => {
    sh(dir, ['add', '-A']) // --all alone skips untracked; the first commit needs add
    sh(dir, ['-c', 'user.name=wtcheck', '-c', 'user.email=wtcheck@local', 'commit', '-qm', msg])
}

function sandbox(root) {
    sh(root, ['init', '--bare', '-b', 'main', 'origin.git'])
    sh(root, ['clone', '-q', 'origin.git', 'main'])
    const main = join(root, 'main')
    writeFileSync(join(main, 'a.txt'), 'one\n')
    commit(main, 'init')
    sh(main, ['push', '-q', '-u', 'origin', 'main'])

    // landed: re-detached at origin/main (the after-merge state)
    sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'landed'), 'origin/main'])
    // merged branch (merged into main with history, pushed)
    sh(main, ['worktree', 'add', '-q', '-b', 'feat-done', join(root, 'merged'), 'main'])
    const merged = join(root, 'merged')
    writeFileSync(join(merged, 'b.txt'), 'feat\n')
    commit(merged, 'feat work')
    sh(merged, ['push', '-q', '-u', 'origin', 'feat-done'])
    sh(main, ['-c', 'user.name=wtcheck', '-c', 'user.email=wtcheck@local', 'merge', '-q', '--no-ff', 'feat-done', '-m', 'merge feat'])
    sh(main, ['push', '-q', 'origin', 'main'])
    // the law's after-merge state: re-detached at origin/main (#2293 — the
    // sweep's ancestry rule is for DETACHED trees; a branch still bound to a
    // hermetically-unknown ref keeps, exactly as GitHub-less lanes keep)
    sh(merged, ['checkout', '--detach', '-q', 'origin/main'])
    // dirty at old main: modified tracked file (detached — main is checked out "here")
    sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'dirty'), 'main'])
    writeFileSync(join(root, 'dirty', 'a.txt'), 'local edit\n')
    // pushed-unmerged branch (ahead of main on origin, main never moved)
    sh(main, ['worktree', 'add', '-q', '-b', 'feat-open', join(root, 'ahead'), 'main'])
    const ahead = join(root, 'ahead')
    writeFileSync(join(ahead, 'c.txt'), 'open\n')
    commit(ahead, 'open work')
    sh(ahead, ['push', '-q', '-u', 'origin', 'feat-open'])
    // detached at a commit main does not carry
    sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'weird'), 'feat-open'])
    // #2293: fresh lane worktree — clean, branch-bound, HEAD == origin/main.
    // The exact state `worktree add -b forge/<slug> origin/main` creates; must KEEP.
    sh(main, ['worktree', 'add', '-q', '-b', 'forge-live', join(root, 'fresh'), 'origin/main'])
    return main
}

function runTool(repoPath, extra = []) {
    return execFileSync('node', [RUNNER, '--repo', repoPath, '--nogh', '--nofetch', ...extra],
        { encoding: 'utf8', timeout: 60000 })
}

try {
    const root = mkdtempSync(join(tmpdir(), 'wtcheck-'))
    try {
        const main = sandbox(root)
        const out = runTool(main, ['--run'])
        ok(out.includes('PURGE') && out.includes(`${join(root, 'landed')}`), 'sandbox: detached-at-main purged', out)
        ok(out.includes('PURGE') && out.includes(`${join(root, 'merged')}`), 'sandbox: merged-branch purged')
        ok(out.includes('KEEP') && out.includes('dirty') && out.includes('uncommitted'), 'sandbox: dirty kept')
        ok(out.includes('KEEP') && out.includes('ahead') && out.includes('pushed, unmerged'), 'sandbox: pushed-unmerged kept')
        ok(out.includes('KEEP') && out.includes('weird') && out.includes('detached off main'), 'sandbox: detached-off-main kept')
        ok(out.includes('KEEP') && out.includes('fresh') && out.includes('unpushed commits'), 'sandbox: fresh lane worktree kept (#2293)', out)
        ok(out.includes('DONE purged=2 kept=5'), 'sandbox: tally 2/5', out.split('\n').filter((l) => l.startsWith('DONE'))[0])
        ok(!existsSync(join(root, 'landed')) && !existsSync(join(root, 'merged')), 'sandbox: landed dirs gone from disk')
        ok(existsSync(join(root, 'dirty')) && existsSync(join(root, 'ahead')) && existsSync(join(root, 'weird')), 'sandbox: keeper dirs still on disk')
        ok(existsSync(join(root, 'fresh')), 'sandbox: fresh worktree still on disk (#2293)')
        ok(existsSync(join(main, 'b.txt')), 'sandbox: merged content still on main')

        const again = runTool(main, ['--run'])
        ok(again.includes('DONE purged=0'), 'sandbox: rerun idempotent', again.split('\n').filter((l) => l.startsWith('DONE'))[0])

        // cap: two purge candidates, max 1 → exactly one removed
        sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'landed2'), 'origin/main'])
        sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'landed3'), 'origin/main'])
        const capped = runTool(main, ['--run', '--max', '1'])
        ok(capped.includes('DONE purged=1'), 'sandbox: cap honored (1 of 2)', capped.split('\n').filter((l) => l.startsWith('DONE'))[0])
        ok(capped.includes('over cap'), 'sandbox: capped candidate reported')

        // dry default: a fresh landed worktree must survive without --run
        sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'landed4'), 'origin/main'])
        const dry = runTool(main)
        ok(dry.includes('DRY PURGE') && dry.includes('dry=1') &&
            existsSync(join(root, 'landed3')) && existsSync(join(root, 'landed4')), 'sandbox: dry run deletes nothing', dry)

        // ---- C. mutant: strip the dirty guard -----------------------------
        const src = readFileSync(RUNNER, 'utf8')
        const mut = src.replace(/dirty: \(\(\) => \{[^{}]*\}\)\(\)/, 'dirty: false')
        ok(mut !== src, 'mutant: dirty guard was findable')
        const mutRunner = join(root, 'mut', 'worktreepurge.mjs') // endsWith guard must fire
        mkdirSync(join(root, 'mut'), { recursive: true })
        writeFileSync(mutRunner, mut)
        const out2 = execFileSync('node', [mutRunner, '--repo', main, '--nogh', '--nofetch', '--run'],
            { encoding: 'utf8', timeout: 60000 })
        ok(out2.includes('DONE'), 'mutant: mutant runner actually ran', out2)
        ok(!/dirty .*uncommitted work/.test(out2), 'mutant: named dirty-KEEP gone', out2)
        ok(out2.includes('git refused') && out2.includes('dirty'), 'mutant: dirty tree was attempted (only git stopped it)', out2)

        // ---- D. mutant: revert the #2293 detached-gate ----------------------
        // With `&& !wt.branch` removed (the pre-fix rule), the fresh lane
        // worktree — clean, branch-bound, at the tip — purges: the real bug,
        // replayed. Here git does NOT refuse (the tree is genuinely clean), so
        // this mutant proves the gate load-bearing by loss.
        const mut2 = src.replace(/wt\.ancestor && !wt\.branch/, 'wt.ancestor')
        ok(mut2 !== src, 'mutant: #2293 detached-gate was findable')
        const mut2Runner = join(root, 'mut2', 'worktreepurge.mjs')
        mkdirSync(join(root, 'mut2'), { recursive: true })
        writeFileSync(mut2Runner, mut2)
        ok(existsSync(join(root, 'fresh')), 'mutant: fresh worktree still protected pre-mutant')
        const out3 = execFileSync('node', [mut2Runner, '--repo', main, '--nogh', '--nofetch', '--run'],
            { encoding: 'utf8', timeout: 60000 })
        ok(out3.includes('PURGE') && out3.includes(join(root, 'fresh')), 'mutant: pre-fix rule eats the fresh worktree (#2293 reproduced)', out3)
        ok(!existsSync(join(root, 'fresh')), 'mutant: fresh worktree really gone under the mutant')

        // ---- H. #12794 sandbox: the lane-home witness -----------------------
        // The never-moved shape: a session that never called session.move
        // keeps directory=$REPO in the store — its merged tree carries no
        // witness at all. The warden names each ALIVE slot's last log-
        // mentioned worktree via --lane-home. Two landed trees here: one
        // named (in the SYMLINKED spelling — git prints the resolved one, so
        // this also proves the realpath fallback), one not. The named tree
        // KEEP against the cleanest landed proof; the unnamed twin still
        // purges — the witness is selective, and a dead slot (no arg)
        // widens nothing (#2279's sweep keeps working).
        sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'laned'), 'origin/main'])
        sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'laned-un'), 'origin/main'])
        // git prints worktree paths RESOLVED — capture both real spellings
        // BEFORE the run purges the unnamed twin (the layer F precedent).
        const lanedPath = realpathSync(join(root, 'laned'))
        const lanedUnPath = realpathSync(join(root, 'laned-un'))
        const outH = runTool(main, ['--run', '--lane-home', join(root, 'laned')])
        ok(outH.includes(`KEEP ${lanedPath} lane home named in live slot log`),
            'sandbox: a lane-home-named tree keeps despite the landed proof (#12794)', outH)
        ok(outH.includes(`PURGE ${lanedUnPath}`),
            'sandbox: the unnamed twin still purges — the witness is selective', outH)
        ok(existsSync(join(root, 'laned')) && !existsSync(join(root, 'laned-un')),
            'sandbox: named kept on disk, unnamed gone')

        // ---- H2. #12794 regression mutant: the lane-home keep rule regexed out
        // With the rule removed (the pre-fix tool), the named tree purges
        // despite the warden naming it: the incident reproduced. Here git
        // does NOT refuse (the tree is genuinely clean), so the mutant
        // proves the rule load-bearing by loss.
        const mut4 = src.replace(
            /if \(wt\.laneHomed\) return \{ action: 'keep', why: 'lane home named in live slot log \(#12794\)' \}\n/, '')
        ok(mut4 !== src, 'mutant: #12794 lane-home keep rule was findable')
        const mut4Runner = join(root, 'mut4', 'worktreepurge.mjs') // endsWith guard must fire
        mkdirSync(join(root, 'mut4'), { recursive: true })
        writeFileSync(mut4Runner, mut4)
        const outH2 = execFileSync('node', [mut4Runner, '--repo', main, '--nogh', '--nofetch', '--run',
            '--lane-home', join(root, 'laned')],
            { encoding: 'utf8', timeout: 60000 })
        ok(outH2.includes(`PURGE ${lanedPath}`),
            'mutant: pre-fix rule eats the named tree anyway (#12794 reproduced)', outH2)
        ok(!existsSync(join(root, 'laned')), 'mutant: named worktree really gone under the mutant')

        // ---- F. #12788 sandbox: the session-home witness -------------------
        // The incident's shape, replayed hermetically: a worktree detached at
        // origin/main (the after-merge rest state the purge reads as its
        // cleanest landed proof) that is the recorded directory of a LIVE
        // session (mid-turn — session.move does not change the process cwd,
        // so liveCwds cannot see it). The fake store carries two rows: the
        // live home, and a STALE busy session (created 10 h ago — past the
        // 5.5 h bound; busy so the SQL's OR branch returns it and the
        // VERDICT is what declines it). The live tree must KEEP; the stale
        // tree must still PURGE — the witness expires, the #2279 sweep keeps
        // working. Needs the sqlite3 CLI (skip-green without it, the
        // watchrespawncheck precedent).
        let haveSqlite = false
        try { execFileSync('sqlite3', ['--version'], { stdio: 'ignore', timeout: 5000 }); haveSqlite = true } catch { /* skip */ }
        if (!haveSqlite) {
            console.log('SKIP sandbox: #12788 session-home layers (F/G) need the sqlite3 CLI')
        } else {
            const dbPath = join(root, 'fake-opencode.db')
            const nowMs = Date.now()
            const m = (min) => Math.trunc(nowMs - min * 60000)
            const sql = [
                'CREATE TABLE session_v2 (id TEXT, directory TEXT, time_created INT, time_updated INT, time_archived INT, time_idle INT)',
                'CREATE TABLE job (session_id TEXT, status TEXT)',
                `INSERT INTO session_v2 VALUES ('ses_live', '${join(root, 'homed')}', ${m(30)}, ${m(1)}, NULL, NULL)`,
                `INSERT INTO session_v2 VALUES ('ses_stale', '${join(root, 'stalehome')}', ${m(600)}, ${m(595)}, NULL, NULL)`,
            ].map((s) => s + ';').join('\n') // the sqlite3 CLI parses each `;`-terminated statement
            execFileSync('sqlite3', [dbPath], { input: sql, stdio: ['pipe', 'ignore', 'ignore'], timeout: 15000 })
            sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'homed'), 'origin/main'])
            sh(main, ['worktree', 'add', '--detach', '-q', join(root, 'stalehome'), 'origin/main'])
            // git prints worktree paths RESOLVED (/private/var/… under a
            // symlinked $TMPDIR) — assert on the real spelling, the shape the
            // tool's own output carries.
            const homedPath = realpathSync(join(root, 'homed'))
            const stalePath = realpathSync(join(root, 'stalehome'))
            const outF = execFileSync('node', [RUNNER, '--repo', main, '--nogh', '--nofetch', '--db', dbPath, '--run'],
                { encoding: 'utf8', timeout: 60000 })
            ok(outF.includes(`KEEP ${homedPath} live session home`),
                'sandbox: a live session\'s home keeps the landed tree (#12788)', outF)
            ok(outF.includes(`PURGE ${stalePath}`),
                'sandbox: a stale session does not keep its tree — the witness expires', outF)
            ok(existsSync(join(root, 'homed')), 'sandbox: homed dir still on disk')
            ok(!existsSync(join(root, 'stalehome')), 'sandbox: stale-home dir gone from disk')

            // ---- G. #12788 regression mutant: the keep rule regexed out -----
            // With the session-home keep rule removed (the pre-fix tool), the
            // live session's home purges: the incident reproduced. Here git
            // does NOT refuse (the tree is genuinely clean), so this mutant
            // proves the rule load-bearing by loss.
            const mut3 = src.replace(
                /if \(wt\.sessionHomed\) return \{ action: 'keep', why: 'live session home \(#12788\)' \}\n/, '')
            ok(mut3 !== src, 'mutant: #12788 session-home keep rule was findable')
            const mut3Runner = join(root, 'mut3', 'worktreepurge.mjs') // endsWith guard must fire
            mkdirSync(join(root, 'mut3'), { recursive: true })
            writeFileSync(mut3Runner, mut3)
            const out4 = execFileSync('node', [mut3Runner, '--repo', main, '--nogh', '--nofetch', '--db', dbPath, '--run'],
                { encoding: 'utf8', timeout: 60000 })
            ok(out4.includes(`PURGE ${homedPath}`),
                'mutant: pre-fix rule eats the live session\'s home (#12788 reproduced)', out4)
            ok(!existsSync(join(root, 'homed')), 'mutant: homed worktree really gone under the mutant')
        }
    } finally {
        rmSync(root, { recursive: true, force: true })
    }
} catch (e) {
    fail += 1
    const why = (e.stderr || String(e)).toString().trim().split('\n')[0]
    console.log(`FAIL sandbox crashed — ${why}`)
}

// ---- E. #6224 regression — a live `node … --mutate` sweep child keeps its tree ----
// A bare `--mutate` sweep (grindcheck nightly, ws2/ws3/sweep/watch/kart copies)
// spawns children whose cwd is the worktree. Pre-#6224, liveCwds() witnessed
// only opencode/vite, so the warden purge ate in-flight sweep worktrees and
// every dead child counted as a false SURVIVOR (409/606, 2026-12-11 slot-c).
// The collector must see a running mutate child with its cwd inside.
{
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'wtcheck-e-')))
    let child = null
    try {
        const witness = join(root, 'mutate-witness.mjs')
        writeFileSync(witness, 'setTimeout(() => {}, 30000)\n')
        child = spawn(process.execPath, [witness], { cwd: root, stdio: 'ignore' })
        // give pgrep/lsof a moment to see it (synchronous sleep — no timers here)
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 700)
        const cwds = liveCwds()
        ok(cwds.some((w) => w.cwd === root), 'sandbox: live --mutate child witnessed (#6224)',
            JSON.stringify(cwds.map((w) => w.cwd)))
    } finally {
        if (child) child.kill('SIGKILL')
        rmSync(root, { recursive: true, force: true })
    }
}

// Shape pin (#6224 option 2): the bare sweep must self-stamp `.mutant-running`
// for the run's whole life and remove it via finish() — process.exit() skips
// finally, so every bare-sweep exit goes through finish().
{
    const gc = readFileSync(resolve(HERE, 'grindcheck.mjs'), 'utf8')
    const start = gc.indexOf('if (MUTI > -1 && !MUT) {')
    const end = gc.indexOf('\n}\n', start)
    const bare = start > -1 && end > start ? gc.slice(start, end) : ''
    const bareCode = bare.replace(/\/\/.*$/gm, '')
    ok(bare.includes('writeFileSync(stamp') && bare.includes('rmSync(stamp') &&
        !/process\.exit\((?!code)/.test(bareCode),
        'shape: bare sweep self-stamps and finish()es every exit (#6224)')
}

console.log(`\nworktreepurgecheck: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
