// forgecapcheck — the builder hard cap, proven end to end (#8423).
//
//   npm run forgecapcheck
//
// The issue: slot a ran 7 h 40 min on #8253 (2026-12-17) because "time-box
// yourself to 3 hours" is only a sentence — nothing could stop it. The fix is
// scripts/lib/capwatch.mjs (spawned by forge.sh, the QA watchdog's builder
// half). This check runs the REAL lib against a sandbox: a fake gh (records
// every call, answers the four shapes capwatch makes), throwaway git repos
// (a bare origin + a forge/ worktree with an unpushed increment), a fake HOME
// so the worktree matcher anchors like the real one, and a `sleep` stand-in
// for the session. No network, no real issue, no real session, no dev server.
//
// The lies this specifically cannot tell (each is an assertion below):
//   - a 1-minute-cap session that survives its cap (the session ends)
//   - a capped session whose claim stays locked (claim dead + label off)
//   - a capped session whose item never says why (the release comment)
//   - a capped session whose work is lost (the worktree is committed+pushed)
//   - a --mutant-frozen worktree committed anyway (#2047's corpse, shipped)
//   - ANOTHER LANE's claim released by our cap (the namespace fence)
//   - an OLD claim from a past session released by this cap (session-start fence)
//   - a session that ended on its own capped anyway (liveness beats the cap)
//   - the warn artifact missing or arriving after the kill (warn precedes cap)
//   - a dead gh bricking the kill (fail-open: the session still ends)
// Plus the pure `overcap` read `forge status` uses — including the issue's
// own 07:40:12 shape, which must flag.
//
// Proven able to fail (hand-mutation, LANES harness rule): gutting the
// label-delete in capwatch's releaseClaim reddens "the claim is released";
// flipping the alive/cap check order reddens "a session that ended on its
// own is never capped". See the PR.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const capwatch = join(here, 'lib', 'capwatch.mjs')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const git = (cwd, argv) => {
    const r = spawnSync('git', ['-C', cwd, ...argv], { encoding: 'utf8' })
    return r.status === 0 ? (r.stdout ?? '') : null
}

// ---------------------------------------------------------------- fixtures ----
const GH_STUB = `#!/bin/sh
# records every call; answers the four shapes capwatch makes.
# gh semantics: -f/-F carries data -> POST; -X overrides the method.
printf '%s\\n' "gh $*" >> "$GH_CALLS"
[ "$1" = api ] || exit 0
shift
method=GET; path=; body=; hasdata=0
while [ $# -gt 0 ]; do
    case "$1" in
        -X) method=$2; shift 2 ;;
        -f|-F) body=$2; hasdata=1; shift 2 ;;
        -*) shift ;;
        *) path=$1; shift ;;
    esac
done
case "$path" in
    *"/comments"*)
        if [ "$hasdata" = 0 ]; then cat "$GH_COMMENTS"
        else printf '%s\\n' "\${body#body=}" >> "$GH_POSTS"; fi ;;
    *"/labels/building")
        printf '%s\\n' "$path" >> "$GH_DELETES" ;;
    *"/issues?"*)
        cat "$GH_ISSUES" ;;
esac
exit 0
`

function fixture(label, { worktree = true, mutant = false } = {}) {
    const T = mkdtempSync(join(tmpdir(), 'forgecap-'))
    const home = join(T, 'home')
    const wt = join(home, 'Dev', 'forge-worktrees', `retrogames-forge-${label}`)
    mkdirSync(join(T, 'bin'), { recursive: true })
    if (worktree) {
        mkdirSync(wt, { recursive: true })
        git(T, ['init', '--bare', join(T, 'origin.git')])
        git(wt, ['init'])
        git(wt, ['checkout', '-b', `forge/${label}`])
        git(wt, ['config', 'user.email', 'cap@forgecap.test'])
        git(wt, ['config', 'user.name', 'forgecap'])
        git(wt, ['remote', 'add', 'origin', join(T, 'origin.git')])
        writeFileSync(join(wt, 'game.js'), 'export const wip = 1\n')
        git(wt, ['add', '-A'])
        git(wt, ['commit', '-qm', 'initial'])
        // the unpushed increment the cap must save
        writeFileSync(join(wt, 'game.js'), 'export const wip = 2\n')
        if (mutant) writeFileSync(join(wt, '.mutant-running'), 'frozen\n')
    }
    const gh = join(T, 'bin', 'gh')
    writeFileSync(gh, GH_STUB, { mode: 0o755 })
    const log = join(T, 'session.log')
    writeFileSync(log, worktree
        ? `read ${wt}/game.js\nedited ${wt}/game.js\n`
        : 'read src/game.js\nedited src/game.js\n')
    writeFileSync(join(T, 'issues.json'), JSON.stringify([{ number: 9001, title: 'fake claimed item' }]))
    const now = new Date().toISOString()
    const comment = (body, at = now) => JSON.stringify([{ body, created_at: at }])
    writeFileSync(join(T, 'comments.json'), comment(`FORGE (t): claimed ${now} — plan: cap test`))
    for (const f of ['posts', 'deletes', 'calls']) writeFileSync(join(T, f), '')
    return { T, home, wt, log, gh, comment }
}

const read = (T, f) => readFileSync(join(T, f), 'utf8')
const cleanup = (T) => rmSync(T, { recursive: true, force: true })

// Spawn the session stand-in + capwatch; resolve when capwatch exits.
function runCap(fx, { cap = '0.05', poll = '1', slot = 't', sessionSec = 8, extra = [] }) {
    const session = spawn('sleep', [String(sessionSec)])
    // extra may override --gh (the dead-gh leg); capwatch's flag() takes the
    // FIRST occurrence, so the default must not be added when extra carries one
    const capArgs = [capwatch, 'run', '--pid', String(session.pid), '--slot', slot,
        '--log', fx.log, '--cap', cap, '--poll', poll,
        '--state-dir', fx.T, '--slug', 'test/repo', ...extra]
    if (!extra.includes('--gh')) capArgs.push('--gh', fx.gh)
    const capProc = spawn(process.execPath, capArgs, {
        env: { ...process.env, HOME: fx.home, GH_CALLS: join(fx.T, 'calls'), GH_POSTS: join(fx.T, 'posts'), GH_DELETES: join(fx.T, 'deletes'), GH_ISSUES: join(fx.T, 'issues.json'), GH_COMMENTS: join(fx.T, 'comments.json') },
        stdio: ['ignore', 'pipe', 'pipe'],
    })
    let capOut = ''
    capProc.stdout.on('data', (d) => { capOut += d })
    capProc.stderr.on('data', (d) => { capOut += d })
    const budgetMs = Number(cap) * 60_000 + 90_000
    const done = Promise.all([
        new Promise((res) => capProc.once('exit', (code) => res({ code, capOut }))),
        new Promise((res) => session.once('exit', (code, signal) => res({ code, signal }))),
    ]).then(([capDone, sessionDone]) => ({ capDone, sessionDone, pid: session.pid }))
    const timedOut = new Promise((res) => setTimeout(
        () => res({ capDone: { timeout: true, capOut }, sessionDone: { timeout: true }, pid: session.pid }),
        budgetMs))
    return Promise.race([done, timedOut])
}

// ------------------------------------------------------- overcap (pure) -----
section('OVERCAP (the read `forge status` uses)')
{
    const oc = (argv) => {
        const r = spawnSync(process.execPath, [capwatch, 'overcap', ...argv], { encoding: 'utf8' })
        return { out: r.stdout ?? '', code: r.status }
    }
    // the issue's own shape: slot a ran 7 h 40 min on #8253
    const issue = oc(['--etime', '07:40:12', '--cap', '180', '--pid', '4242'])
    ok(issue.code === 0 && issue.out.includes('OVER CAP') && issue.out.includes('460 min'),
        `the 7h40m session shape does not flag: ${JSON.stringify(issue.out)}`)
    ok(issue.out.includes('kill 4242'), 'the over-cap flag does not name the pid to end by hand')
    ok(oc(['--etime', '2-03:04:05', '--cap', '180']).out.includes('OVER CAP'), 'a 2-day etime does not flag')
    ok(oc(['--etime', '23:04', '--cap', '180']).out === '', 'a 23-min session flags as over cap')
    ok(oc(['--etime', '59:59', '--cap', '60']).out === '', '59:59 flags under a 60-min cap')
    ok(oc(['--etime', '1:00:00', '--cap', '60']).out.includes('OVER CAP'), 'exactly the cap does not flag')
    const bad = oc(['--etime', 'garbage', '--cap', '60'])
    ok(bad.code === 2 && bad.out === '', 'a garbage etime must exit 2 with no output, never a false flag')
}

// ------------------------------------------- the 1-minute cap, end to end ----
section('THE CAP (a session with a 1-minute cap ends, its claim is released, the item says why)')
{
    const fx = fixture('capslug')
    const capwarn = join(fx.T, 'capwarn-t')
    const run = runCap(fx, { cap: '1', poll: '1', sessionSec: 300 })
    // the warn artifact must appear LONG before the cap (warnAt = 0 for short caps)
    const warnedAt = Date.now()
    let warnSeen = false
    while (Date.now() - warnedAt < 20_000) {
        if (existsSync(capwarn)) { warnSeen = true; break }
        await new Promise((r) => setTimeout(r, 500))
    }
    ok(warnSeen, 'the capwarn artifact never appeared before the cap — no warning was given')
    const { capDone, sessionDone } = await run
    ok(!capDone.timeout, `capwatch never exited within its budget (stdout: ${capDone.capOut?.slice(0, 200)})`)
    ok(sessionDone.signal === 'SIGTERM', `the session was not ended by the cap (exit ${JSON.stringify(sessionDone)})`)
    ok(capDone.code === 0, `capwatch exited ${capDone.code}, want 0`)
    // the claim: released, and the item says why
    const posts = read(fx.T, 'posts')
    ok(posts.startsWith('FORGE (t): claim dead'), `no release comment on the item: ${JSON.stringify(posts.slice(0, 120))}`)
    ok(posts.includes('hard cap') && posts.includes('1-minute'), 'the release comment does not say why (the hard cap)')
    ok(posts.includes('forge/capslug'), 'the release comment does not name the pushed branch')
    ok(read(fx.T, 'deletes').includes('labels/building'), 'the building label was never removed — the claim stays locked')
    ok(read(fx.T, 'calls').includes('labels=building'), 'the release never queried the building-labeled issues')
    // the work: committed and pushed
    const pushed = git(join(fx.T, 'origin.git'), ['log', '-1', '--format=%s', 'forge/capslug'])
    ok(pushed !== null && pushed.includes('hard cap'), `the worktree was never pushed (origin log: ${JSON.stringify(pushed)})`)
    ok(git(fx.wt, ['status', '--porcelain'])?.trim() === '', 'the worktree is still dirty after the save')
    // the warn precedes the cap in the log, and the warning file is cleaned up
    const logText = read(fx.T, 'session.log')
    const wi = logText.indexOf('HARD CAP WARN')
    const ci = logText.indexOf('HARD CAP 1m')
    ok(wi !== -1 && ci !== -1 && wi < ci, 'the log carries no WARN-before-cap ordering')
    ok(!existsSync(capwarn), 'the capwarn artifact outlived the session')
    cleanup(fx.T)
}

// ------------------------------------------------- ended on its own ----------
section('NATURAL END (a session that ends on its own is never capped)')
{
    const fx = fixture('natural')
    // poll (5 s) > cap (3 s) ON PURPOSE: the session dies at 1 s, between two
    // polls that straddle the cap. With the cap check ahead of the liveness
    // check, this dead session would be "capped" at t=5 s — committed,
    // released and killed after the fact. The liveness check must run first.
    const { capDone, sessionDone } = await runCap(fx, { cap: '0.05', poll: '5', sessionSec: 1 })
    ok(!capDone.timeout && capDone.code === 0, `capwatch misbehaved on a natural end: ${JSON.stringify(capDone.code)} ${capDone.capOut?.slice(0, 120)}`)
    ok(sessionDone.code === 0, `the session did not end naturally (signal ${sessionDone.signal})`)
    ok(read(fx.T, 'posts') === '', 'a naturally-ended session got a release comment anyway')
    ok(read(fx.T, 'deletes') === '', 'a naturally-ended session lost its building label anyway')
    ok(git(join(fx.T, 'origin.git'), ['rev-parse', '--verify', 'forge/natural']) === null, 'a naturally-ended session got its worktree committed anyway')
    ok(!read(fx.T, 'session.log').includes('saving, then stopping'), 'the cap action line fired on a natural end')
    ok(!existsSync(join(fx.T, 'capwarn-natural')), 'the capwarn artifact outlived a natural end')
    cleanup(fx.T)
}

// ------------------------------------------------- mutant freeze (#2047) -----
section('MUTANT FREEZE (a --mutant-frozen worktree is never committed)')
{
    const fx = fixture('frozen', { mutant: true })
    const { capDone, sessionDone } = await runCap(fx, { cap: '0.05', poll: '1', sessionSec: 8 })
    ok(!capDone.timeout && capDone.code === 0, `capwatch misbehaved on a frozen tree: ${capDone.capOut?.slice(0, 120)}`)
    ok(sessionDone.signal === 'SIGTERM', 'the frozen-tree session was not ended')
    ok(git(join(fx.T, 'origin.git'), ['rev-parse', '--verify', 'forge/frozen']) === null, 'a --mutant-frozen worktree was committed and pushed (#2047)')
    ok(git(fx.wt, ['log', '-1', '--format=%s']) === 'initial\n', 'the frozen worktree got a new commit')
    const posts = read(fx.T, 'posts')
    ok(posts.includes('claim dead') && posts.includes('--mutant run'), 'the frozen-tree release comment does not say why the work was not saved')
    ok(read(fx.T, 'deletes').includes('labels/building'), 'the frozen-tree session kept its claim locked')
    cleanup(fx.T)
}

// ------------------------------------------------- no worktree, dead gh ------
section('FAIL-OPEN (no worktree in the log / a dead gh never block the kill)')
{
    const fx = fixture('nowt', { worktree: false })
    const { capDone, sessionDone } = await runCap(fx, { cap: '0.05', poll: '1', sessionSec: 8 })
    ok(!capDone.timeout && capDone.code === 0, 'capwatch failed with no worktree in the log')
    ok(sessionDone.signal === 'SIGTERM', 'no-worktree session was not ended')
    ok(read(fx.T, 'posts').includes('no forge worktree was found'), 'the release comment does not say there was nothing to save')
    cleanup(fx.T)

    const fx2 = fixture('deadgh')
    const { capDone: d1, sessionDone: d2 } = await runCap(fx2, { cap: '0.05', poll: '1', sessionSec: 8, extra: ['--gh', join(fx2.T, 'bin', 'no-such-gh')] })
    ok(!d1.timeout && d1.code === 0, 'capwatch failed when gh is missing')
    ok(d2.signal === 'SIGTERM', 'a dead-gh session was not ended — the cap must still land')
    ok(read(fx2.T, 'posts') === '', 'a dead-gh run posted a release comment it could not verify')
    cleanup(fx2.T)
}

// ------------------------------------------------- the namespace fence -------
section("FENCE (another lane's claim and an old claim are never released by our cap)")
{
    // another lane holds the item: newest namespace comment is FORGE (b)
    const fx = fixture('otherlane')
    writeFileSync(join(fx.T, 'comments.json'), fx.comment('FORGE (b): claimed 2026-12-17T16:00Z — plan: theirs'))
    const { capDone, sessionDone } = await runCap(fx, { cap: '0.05', poll: '1', sessionSec: 8 })
    ok(!capDone.timeout && capDone.code === 0, 'capwatch failed on the other-lane fence')
    ok(sessionDone.signal === 'SIGTERM', 'the fenced session was not ended')
    ok(read(fx.T, 'posts') === '', "our cap released ANOTHER LANE's claim")
    ok(read(fx.T, 'deletes') === '', "our cap stripped the building label off ANOTHER LANE's item")
    cleanup(fx.T)

    // our slot's claim, already released: nothing to do
    const fx2 = fixture('released')
    writeFileSync(join(fx2.T, 'comments.json'), fx2.comment('FORGE (t): claim dead — already yielded'))
    await runCap(fx2, { cap: '0.05', poll: '1', sessionSec: 8 })
    ok(read(fx2.T, 'posts') === '', 'an already-released item got a second release comment')
    cleanup(fx2.T)

    // an OLD claim from a past session (predates this session's start): stays put
    const fx3 = fixture('oldclaim')
    const old = new Date(Date.now() - 3 * 3600_000).toISOString()
    writeFileSync(join(fx3.T, 'comments.json'), fx3.comment('FORGE (t): claimed 2026-12-17T04:00Z — plan: a session hours ago', old))
    await runCap(fx3, { cap: '0.05', poll: '1', sessionSec: 8 })
    ok(read(fx3.T, 'posts') === '', 'our cap released a claim an OLD session made — the session-start fence is broken')
    cleanup(fx3.T)
}

console.log(`\n${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log(`  \x1b[31mFAIL\x1b[0m ${f}`)
process.exit(fails.length ? 1 : 0)