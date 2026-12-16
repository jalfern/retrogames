// #7928 — the machine-local witness on the merge path.
//
// The 2026-12-16 mini collision, in one line: a session merged a PR while
// another live session was verifying the SAME branch on this box — the merge
// deleted the working worktree out from under it and SIGTERMed its dev server.
// The GitHub comment record could not see that: both sessions spoke in the
// same `QA (mini):` namespace, and a fresh checkpoint is indistinguishable
// from a fresh ship comment. What the comment record CANNOT erase is the
// machine itself: a worktree holding the merge branch that carries UNPUSHED
// COMMITS or UNCOMMITTED (tracked) WORK is a session that is still inside it —
// whatever its comments say, and whoever is about to merge.
//
// So forge-merge.sh consults this witness BEFORE any merge traffic:
//   - the CALLING worktree with unpushed commits  -> the PR does not carry
//     them; merging ships a branch that is not what is on disk (#5713's
//     post-merge tie, moved to where it can still prevent the merge).
//   - the calling worktree with tracked dirt      -> step 4's law is commit
//     before merge; a dirty tree at merge time is unshipped work.
//   - ANOTHER worktree holding the branch dirty/unpushed -> a live session is
//     inside it (git normally refuses a second checkout of one branch, but
//     --force and stale-registration edges exist); merging over it destroys
//     that session's footing — the exact #7928 shape.
//   - a holder whose git reads fail               -> HOLD. A blind witness is
//     never a pass (#3120's law: silence never merges).
//
// Pure decision (witness): deterministic, pinned by scripts/mergecheck.mjs
// (scenario W unit + U/V end-to-end). The collector only translates
// `git worktree list --porcelain` / `git status` / `git rev-list` into that
// shape.
//
// CLI: node scripts/lib/unpushed.mjs --branch <br> [--self <path>]
//   exit 0 = CLEAR (nothing holds the branch with unpushed/uncommitted work)
//   exit 1 = HOLD  (reason on stderr — the merge must not fire)
//   exit 2 = usage

import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

const norm = (p) => {
    try { return realpathSync(String(p || '')).replace(/\/+$/, ''); } catch { return String(p || '').replace(/\/+$/, ''); }
};

// holders: [{ path, dirty, unpushed, readable }] — worktrees holding the branch.
// self:    the caller's worktree path (the one running the merge), '' = unknown.
export function witness(holders, self = '') {
    if (!Array.isArray(holders)) return { hold: true, why: 'witness input is not an array — failing closed' };
    const me = norm(self);
    for (const h of holders) {
        if (!h || typeof h.path !== 'string' || !h.path) return { hold: true, why: 'a holder entry is malformed — failing closed' };
        if (h.readable === false) return { hold: true, why: `the witness could not read ${h.path} — failing closed (a blind witness is never a pass)` };
        const isSelf = me !== '' && norm(h.path) === me;
        const unpushed = Number(h.unpushed) || 0;
        if (isSelf) {
            if (unpushed > 0) {
                return { hold: true, why: `this worktree holds ${unpushed} unpushed commit(s) — the PR does not carry them; push before merging (the merge would ship a branch that is not what is on disk)` };
            }
            if (h.dirty) {
                return { hold: true, why: 'this worktree carries uncommitted (tracked) work — commit it before merging; a dirty tree at merge time is unshipped work' };
            }
            continue;
        }
        if (h.dirty || unpushed > 0) {
            const what = [h.dirty ? 'uncommitted work' : null, unpushed > 0 ? `${unpushed} unpushed commit(s)` : null].filter(Boolean).join(' and ');
            return { hold: true, why: `another worktree (${h.path}) holds the merge branch with ${what} — a session is inside it; merging now destroys its footing (#7928)` };
        }
    }
    return { hold: false, why: '' };
}

// Collect the worktrees holding `branch` on THIS machine, with the two
// machine-local readings each carries: tracked dirt and unpushed commits.
// Returns null only when the worktree list itself is unreadable.
export function collectHolders(branch) {
    let out;
    try { out = execFileSync('git', ['worktree', 'list', '--porcelain'], { encoding: 'utf8' }); } catch { return null; }
    const holders = [];
    let path = null;
    for (const line of out.split('\n')) {
        if (line.startsWith('worktree ')) path = line.slice('worktree '.length).trim();
        else if (line.startsWith('branch ') && path
            && line.slice('branch '.length).trim() === `refs/heads/${branch}`) {
            let dirty = false, unpushed = 0, readable = true;
            try {
                // Tracked dirt only: untracked artifacts (logs, screenshots)
                // are the normal shape of a worktree mid-session and never
                // block a merge; a MODIFIED TRACKED file at merge time is not.
                const st = execFileSync('git', ['status', '--porcelain'], { cwd: path, encoding: 'utf8' });
                dirty = st.split('\n').some((l) => l !== '' && !l.startsWith('??'));
            } catch { dirty = true; readable = false; }
            try {
                // Unpushed = commits reachable from HEAD but from no origin ref.
                // Pushed-and-in-sync branches read 0; a branch whose remote is
                // gone reads its whole local history (correct: nothing carries it).
                const n = execFileSync('git', ['rev-list', '--count', 'HEAD', '--not', '--remotes=origin'], { cwd: path, encoding: 'utf8' }).trim();
                unpushed = Number(n) || 0;
            } catch { readable = false; }
            holders.push({ path: norm(path), dirty, unpushed, readable });
            path = null;
        }
    }
    return holders;
}

// --- CLI (forge-merge.sh runs it preflight; mergecheck runs it directly) ----
if (process.argv[1] && /\/unpushed\.mjs$/.test(process.argv[1])) {
    const a = process.argv.slice(2);
    const arg = (k) => a[a.indexOf(k) + 1];
    const branch = arg('--branch');
    const self = arg('--self') || '';
    if (!branch) { console.error('usage: unpushed.mjs --branch <br> [--self <path>]'); process.exit(2); }
    const holders = collectHolders(branch);
    if (holders == null) { console.error('unpushed: HOLD — the worktree list is unreadable; failing closed (#7928)'); process.exit(1); }
    const v = witness(holders, self);
    if (v.hold) { console.error(`unpushed: HOLD — ${v.why}`); process.exit(1); }
    console.log(`unpushed: CLEAR — no worktree holds ${branch} with unpushed or uncommitted work`);
    process.exit(0);
}