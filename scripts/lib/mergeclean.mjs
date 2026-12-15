// #3013 — gh pr merge --delete-branch cleanup dies when a stale worktree
// squats on `main`: the merge lands server-side, gh exits 1 on its local
// bookkeeping ("fatal: 'main' is already used by worktree at …"), and the
// remote branch delete never runs (2nd bite: #3012; 1st: #2975's note).
// This lib is the shared logic for the fix:
//   warn-squats — list worktrees with `refs/heads/main` checked out (advisory)
//   reap        — `git worktree remove` the CLEAN ones (never --force: a dirty
//                 squat belongs to a live lane; name it and leave it)
//   post <br>   — after a merge attempt: trust PR *state* from GitHub, not gh's
//                 exit code, and complete the cleanup gh skipped. The PR is
//                 resolved explicitly by branch (#3070 — `gh pr view --repo`
//                 without a positional cannot infer, and gh's half-cleanup
//                 may already have moved the lane off its branch). A name
//                 match is not identity (#5713): the PR's head SHA must equal
//                 the branch tip — or, once the branch is gone, a mergedAt
//                 fresh enough to be this session's — before cleanup runs.
// CLI: node scripts/lib/mergeclean.mjs warn-squats | reap | post <branch>
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

const REPO = process.env.REPO || 'jalfern/retrogames';

function git(args, opt = {}) {
    return execFileSync('git', args, { encoding: 'utf8', ...opt }).trim();
}
function gitOk(args, opt = {}) {
    try { git(args, opt); return true; } catch { return false; }
}
function gh(args) {
    return execFileSync('gh', args, { encoding: 'utf8' }).trim();
}

// Worktrees holding the `main` branch (a detached HEAD AT main is legal —
// plumbing checkouts work that way; only a checked-out branch squats on it).
export function mainSquats() {
    let out;
    try { out = git(['worktree', 'list', '--porcelain']); } catch { return []; }
    const squats = [];
    let path = null, branch = null;
    const flush = () => {
        if (path && branch === 'refs/heads/main') {
            let dirty = false;
            try { dirty = git(['status', '--porcelain'], { cwd: path }) !== ''; } catch { dirty = true; }
            squats.push({ path, dirty });
        }
        path = null; branch = null;
    };
    for (const line of out.split('\n')) {
        if (line.startsWith('worktree ')) { flush(); path = line.slice('worktree '.length).trim(); }
        else if (line.startsWith('branch ')) branch = line.slice('branch '.length).trim();
    }
    flush();
    return squats;
}

function warnSquats(squats) {
    if (!squats.length) return false;
    console.log(`WARN: \`main\` is checked out in ${squats.length} stale worktree(s) — this kills gh's post-merge cleanup (#3013):`);
    for (const s of squats) {
        console.log(s.dirty
            ? `  ${s.path} (DIRTY — belongs to a live lane; reap by hand once it commits/stashes: git worktree remove '${s.path}')`
            : s.reaped === undefined
                ? `  ${s.path} (clean — forge-merge.sh removes it; or: git worktree remove '${s.path}')`
                : s.reaped
                    ? `  ${s.path} (clean — reaped)`
                    : `  ${s.path} (clean but removal failed — reap by hand: git worktree remove '${s.path}')`);
    }
    return true;
}

// Remove clean squatters; report, never fail the caller over a dirty one.
export function reapSquats() {
    const squats = mainSquats();
    for (const s of squats) {
        if (s.dirty) continue;
        try { git(['worktree', 'remove', s.path]); s.reaped = true; } catch { s.reaped = false; }
    }
    warnSquats(squats);
    return squats;
}

// Worktree paths holding `branch` checked out (#7487 — such a tree is NAMED
// and left in place, never destroyed by merge cleanup).
export function worktreeHolding(branch) {
    let out;
    try { out = git(['worktree', 'list', '--porcelain']); } catch { return []; }
    const holders = [];
    let path = null;
    for (const line of out.split('\n')) {
        if (line.startsWith('worktree ')) path = line.slice('worktree '.length).trim();
        else if (line.startsWith('branch ') && path
            && line.slice('branch '.length).trim() === `refs/heads/${branch}`) holders.push(path);
    }
    return holders;
}

// Runs in the lane worktree after `gh pr merge --squash` (#7487: gh gets no
// local-cleanup authority — no --delete-branch — so every step below is ours).
// Server state is the only truth that matters (#2975: gh can exit 1 AFTER a
// successful merge). Completes every cleanup step gh may have skipped.
// #5713-fresh window: post runs seconds after `gh pr merge` returns, so a PR
// recorded merged inside this window is this session's; a stale same-name PR
// was merged long ago and must never pass as today's.
const MERGE_FRESH_S = 1800;

export function postMerge(branch) {
    let state = '', headOid = '', mergedAt = '';
    try {
        // #3070 (3rd bite): the branch is the positional argument. `gh pr view`
        // refuses `--repo` without one ("argument required"), and the old
        // number-less form died exactly here after gh's half-cleanup moved the
        // lane off its branch — killing all cleanup below. Branch lookup is
        // server-side and survives --delete-branch (verified: MERGED #3065).
        // #5713: headRefOid + mergedAt ride along — the local proof that the
        // server's MERGED refers to THIS lane's work, not a reused branch name.
        const info = JSON.parse(gh(['pr', 'view', branch, '--repo', REPO, '--json', 'state,headRefName,headRefOid,mergedAt']));
        if (info.headRefName !== branch) {
            console.error(`mergeclean: gh resolved PR for ${info.headRefName}, not ${branch} — refusing on ambiguity.`);
            return 2;
        }
        state = info.state;
        headOid = String(info.headRefOid || '').trim();
        mergedAt = String(info.mergedAt || '').trim();
    } catch (e) {
        console.error(`mergeclean: cannot read PR state for ${branch}: ${e.message.split('\n')[0]}`);
        return 2;
    }
    if (state !== 'MERGED') {
        console.error(`mergeclean: PR for ${branch} is ${state} — nothing merged, leaving every ref untouched.`);
        return 2;
    }
    // #5713 — branch name is not identity. `gh pr view <branch>` resolves ANY PR
    // that ever carried this head branch, so a stale merged PR whose name was
    // reused answers MERGED while this session shipped nothing (2026-12-09: a QA
    // lane's uncommitted work was declared shipped and its lane cleaned up over
    // old PR #5212). Demand local proof before any cleanup step runs.
    let tip = '';
    try { tip = git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]); } catch { /* branch gone */ }
    if (tip) {
        if (!headOid) {
            console.error(`mergeclean: PR for ${branch} is MERGED but reports no head SHA — cannot verify it is this lane's work (#5713). Touching nothing.`);
            return 2;
        }
        if (tip !== headOid) {
            console.error(`mergeclean: PR for ${branch} is MERGED at ${headOid.slice(0, 7)}, but this branch's tip is ${tip.slice(0, 7)} — a stale same-name PR (#5713), not this session's merge. Your work is unshipped: commit, push and open a real PR. Touching nothing.`);
            return 2;
        }
    } else {
        // gh's own cleanup got all the way home (nothing held `main`): it deleted
        // the branch, so the tip tie is gone with it. Merge recency is the only
        // local proof left — a stale same-name PR was merged long ago and
        // refuses; future clock skew refuses too (fail closed).
        const ageS = mergedAt ? (Date.now() - Date.parse(mergedAt)) / 1000 : NaN;
        if (!Number.isFinite(ageS) || ageS > MERGE_FRESH_S || ageS < -300) {
            console.error(`mergeclean: local branch ${branch} is gone and the MERGED PR's merge time (${mergedAt || 'none'}) is not this session's (#5713) — cannot verify. If the merge landed through the web UI earlier, cleanup already ran; otherwise investigate before retrying. Touching nothing.`);
            return 2;
        }
    }
    console.log(`mergeclean: PR for ${branch} is MERGED (server truth) — completing cleanup gh may have skipped`);
    git(['fetch', '--prune', 'origin']);
    // (a) remote branch delete gh never ran
    let remoteGone;
    try {
        execFileSync('git', ['ls-remote', '--exit-code', '--heads', 'origin', branch], { stdio: 'pipe' });
        try { git(['push', 'origin', '--delete', branch]); remoteGone = true; }
        catch { remoteGone = false; }
    } catch { remoteGone = true; } // ls-remote exit 1 = no such ref = already gone
    // (b) re-detach this lane at origin/main (gh auto-switches onto main when its
    // cleanup gets that far; when it dies earlier we still must not leave main's
    // law "main checked out nowhere" violated by our own branch)
    git(['checkout', '--detach', 'origin/main']);
    // (c) local branch delete — #7487: a worktree holding the branch is NAMED
    // and left in place. gh's --delete-branch used to worktree-remove such a
    // tree from the merge path — another lane's uncommitted work, destroyed —
    // and forge-merge no longer hands gh that authority. This is the last
    // local step: git's own refusal (a checked-out branch cannot die) kept the
    // tree alive only by accident and without a name. Now the refusal is
    // deliberate and the tree is on the record.
    let localGone;
    if (git(['branch', '--list', branch])) {
        const holders = worktreeHolding(branch);
        if (holders.length) {
            localGone = false;
            console.warn(`mergeclean: local branch ${branch} is checked out in ${holders.length} worktree(s) — left in place, never destroyed (#7487):`);
            for (const h of holders) console.warn(`  ${h}`);
        } else {
            try { git(['branch', '-D', branch]); localGone = true; }
            catch { console.warn(`mergeclean: local branch ${branch} still held elsewhere — delete by hand: git branch -D ${branch}`); localGone = false; }
        }
    } else localGone = true;
    // (d) reap any main-squatter that killed gh's cleanup in the first place
    reapSquats();
    // (e) sweep the stray local `main` both slots woke on (#3070): gh's deep
    // half-cleanup checks the lane out onto local main before dying. Detached
    // above, that branch is now free and merged — but guarded: -d only, and a
    // main still held by a dirty squat or unmerged is named, never destroyed.
    let mainGone = 'none';
    if (git(['branch', '--list', 'main'])) {
        try { git(['branch', '-d', 'main']); mainGone = true; }
        catch { mainGone = false; console.warn('mergeclean: local `main` still held or unmerged — delete by hand once free: git branch -d main'); }
    }
    console.log(`mergeclean: done (remote branch ${remoteGone ? 'gone' : 'STILL PRESENT'}, lane detached at origin/main${localGone ? ', local branch deleted' : ', local branch kept'}${mainGone === true ? ', stray main swept' : mainGone === false ? ', stray main KEPT' : ''})`);
    return 0;
}

if (process.argv[1] && import.meta.filename === realpathSync(process.argv[1])) {
    const cmd = process.argv[2];
    if (cmd === 'warn-squats') { warnSquats(mainSquats()); process.exit(0); }
    else if (cmd === 'reap') { reapSquats(); process.exit(0); }
    else if (cmd === 'post') {
        const branch = process.argv[3];
        if (!branch) { console.error('usage: mergeclean.mjs post <branch>'); process.exit(2); }
        process.exit(postMerge(branch));
    } else {
        console.error('usage: mergeclean.mjs warn-squats | reap | post <branch>');
        process.exit(2);
    }
}
