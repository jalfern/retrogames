// mergecheck — #3013 proof, no network, no real repo.
// Builds sandbox git repos (bare origin + plumbing clone + lane worktree on a
// forge/* branch + a worktree squatting on `main`) and replays the trap that
// ate two merges' cleanup (#2975, #3012): gh merges server-side, its local
// bookkeeping dies on `'main' is already used by worktree`, the remote branch
// delete never runs. A fake `gh` on PATH does exactly that. Then runs the
// real scripts/forge-merge.sh against the sandbox and asserts the fix:
//   A clean squat    — exit 0, remote branch deleted, lane detached at
//                    origin/main holding the squash commit, local branch gone,
//                    squat reaped; preflight warns via main-ok.sh and the lib.
//   B dirty squat    — squat is NOT destroyed (named DIRTY), merge cleanup
//                    still completes.
//   C nothing merged — exit non-zero and NOTHING is touched (no deletes).
//   D deep half-cleanup (#3070) — gh merged, deleted the remote branch and
//                    switched the lane onto local `main` before dying; the fix
//                    resolves the PR by branch and still completes (the old
//                    number-less `gh pr view --repo` dies in this scenario).
//   E lane on main   — forge-merge.sh refuses to merge from a lane parked on
//                    `main` instead of a PR branch.
//   F late CI (#3120) — `gh pr checks` first exits "no checks reported" (the
//                    head was pushed seconds ago), then PENDING, then SUCCESS:
//                    the wait must poll on and merge only after SUCCESS (the
//                    fake gh logs its calls; merge before success = fail).
//   G never reports  — checks never appear: refuse unverified, touch nothing.
//   H red static     — static FAILURE refuses; gh pr merge never fires.
//   I dropped event (#3269) — the pull_request event never reached the rollup
//                    (checks stay silent forever) but the check-runs API at the
//                    PR's current head sha reports a PR-SUITE static success:
//                    merge, and the log names the fallback as the source.
//                    #11226: "the API" means the PR's own suite — a
//                    workflow_dispatch run's static is advisory (X/Y).
//   J API red        — same silence, failure conclusion at the API: refuse,
//                    merge never fires (a verdict from the fallback can block).
//   L transport red (#4977) — `gh run list` exits 1 (rate-limit 403): main-ok
//                    fails CLOSED (MAIN UNKNOWN, exit 1) after one retry, the
//                    advisory read warns "verdict unreadable" instead of
//                    wedging, and forge-merge refuses before any merge traffic.
//   Q–T superseded CANCELLED (#7642) — the rollup answers CANCELLED because a
//                    newer run superseded the PR's `static` run. The fix
//                    consults the check-runs API at the head sha and only the
//                    NEWEST PR-SUITE static run decides: the rerun's success
//                    merges (Q), dead refuses (R), live re-queries until it
//                    passes (S); T pins the ordering trap — the fallback's
//                    `| last` read a superseded SUCCESS over a dead newest
//                    run, the started_at sort refuses. #11226: the verdict's
//                    SOURCE is law — check-runs map to run events via
//                    check_suite.id, and only a pull_request run's static can
//                    satisfy the gate.
//   U unpushed self (#7928) — the lane's worktree carries a commit the PR
//                    never got: the witness refuses BEFORE merge traffic; the
//                    merge would ship a branch that is not what is on disk.
//   V dirty self (#7928)    — the lane's worktree carries uncommitted tracked
//                    work at merge time: refused; step 4's law is commit first.
//   W witness unit (#7928)  — the pure decision, pinned without git: another
//                    worktree holding the branch dirty/unpushed refuses (the
//                    #7928 collision shape — a merge over a live session's
//                    worktree), an unreadable witness fails closed, a clean
//                    self clears.
//   X dispatch-only (#11226) — the #11202 shape via the silence path: the
//                    rollup stays empty while a workflow_dispatch run's static
//                    SUCCESS stands alone at the head sha. The gate evaluates
//                    the PR's OWN suite and a dispatch verdict never flips
//                    mergeable_state: the wait times out refused, the refusal
//                    names #11226 and the rerun/re-push recovery, merge never
//                    fires (the old code burned the attempt on a doomed merge).
//   Y cancelled+dispatch (#11226) — the #11202 shape via the #7642 path:
//                    CANCELLED rollup, dispatch-run success is the only static
//                    at the sha: refuses at once with the recovery named.
//   Z policy refusal (#11226) — the merge itself is refused by the base-branch
//                    policy after a PR-suite SUCCESS: forge-merge reruns the
//                    PR's own latest completed pull_request run, re-waits, and
//                    retries ONCE — the second attempt lands, post completes.
//   AA dirty PR (#7267, rediscovered as #11319) — the branch conflicts with
//                    main: GitHub cannot build refs/pull/N/merge, so no
//                    pull_request run EVER attaches and the rollup stays
//                    silent exactly like a dropped event. The per-poll
//                    mergeable=false read must refuse AT THE FIRST POLL with
//                    the rebase recovery — no merge traffic, no timeout burn.
//                    Lane mini played six trigger attempts (push, close+reopen
//                    ×3) against that deadlock on PR #11277 before a rebase
//                    resolved it in seconds; the 90-minute liveness clock
//                    burned the whole time.
//npm run mergecheck
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { witness } from './lib/unpushed.mjs';   // #7928 scenario W pins the pure decision

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const say = s => process.stdout.write(s + '\n');
function ok(cond, name) {
    if (cond) { pass++; say(`  ok   ${name}`); }
    else { fail++; say(`  FAIL ${name}`); }
}
function run(cmd, args, cwd, env) {
    // Guard: an undefined cwd silently runs in the HOST repo — sandbox surgery
    // with a missing sandbox key nearly rewound the real worktree's branch
    // (2026-12-14). Every call below passes an explicit sandbox path.
    if (!cwd) throw new Error(`run: cwd required (${cmd} ${args.join(' ')})`);
    return spawnSync(cmd, args, { cwd, env: { ...process.env, ...env }, encoding: 'utf8' });
}
const git = (args, cwd, env) => run('git', args, cwd, env);

const GITCFG = {
    GIT_AUTHOR_NAME: 'mc', GIT_AUTHOR_EMAIL: 'mc@localhost',
    GIT_COMMITTER_NAME: 'mc', GIT_COMMITTER_EMAIL: 'mc@localhost',
    GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
    REPO: 'fake/repo', FAKE_BRANCH: 'forge/testfix',
};

const FAKE_GH = `#!/bin/zsh
# fake gh for the #3013 sandbox: static passes; merge lands server-side then
# dies like real gh does against a main-squatting worktree (exit 1, no remote
# delete). FAKE_MERGE=none fails the merge outright.
jqexpr=""
args=("$@")
for ((i=1; i<=$#args; i++)); do [[ "\${args[$i]}" == "--jq" ]] && jqexpr="\${args[$((i+1))]}"
done
emit() { if [[ -n "$jqexpr" ]]; then print -r -- "$1" | jq -r "$jqexpr"; else print -r -- "$1"; fi }
 seqtok() {
   # consume FAKE_SEQ one line per pr-checks call; the last token sticks.
   # #3120: replays CI being behind a fresh push ("no checks reported"),
   # then PENDING, then reporting — calls logged so the test can prove the
   # merge waited instead of falling through on an unknown state.
   if [[ -n "$FAKE_SEQ" && -s "$FAKE_SEQ" ]]; then
     tok=$(head -n1 "$FAKE_SEQ")
     if [[ $(wc -l < "$FAKE_SEQ") -gt 1 ]]; then tail -n +2 "$FAKE_SEQ" > "$FAKE_SEQ.t"; mv "$FAKE_SEQ.t" "$FAKE_SEQ"; fi
   else
     tok=success
   fi
 }
case "$1" in
  run)
    # #4280 - FAKE_RUNS drives gh run list so a test can prove main-ok.sh reads
    # the last DECIDED verdict: a newest cancelled row must not mask an older
    # failure, and must never read as green on its own. Default stays the old [].
    # #4977 - runs_error / heist_error: the gh API transport fails (exit 1, message
    # on stderr, no stdout — what a rate-limit 403 looks like). main-ok.sh must
    # fail CLOSED on that, not read the silence as "nightly has not run yet".
    # Only these tokens log 'runs' lines to FAKE_LOG (retry-count proof for
    # section L); the verdict tokens stay silent so sections F/K log shapes hold.
    # #11226 — gh run rerun <id>: the policy-refusal recovery. Log the rerun
    # (the retry scenario proves the ordering) and succeed.
    if [[ "\${2:-}" == "rerun" ]]; then
      [[ -n "$FAKE_LOG" ]] && print -r -- "rerun:\${3:-?}" >> "$FAKE_LOG"
      exit 0
    fi
    wf=""
    for ((i=1; i<=$#args; i++)); do [[ "\${args[$i]}" == "--workflow" ]] && wf="\${args[$((i+1))]}"
    done
    case "\${FAKE_RUNS:-empty}" in
      runs_error)
        [[ -n "$FAKE_LOG" ]] && print -r -- runs >> "$FAKE_LOG"
        echo "gh: HTTP 403: rate limit exceeded" >&2; exit 1 ;;
      heist_error)
        if [[ "$wf" == "heist-nightly.yml" ]]; then
          [[ -n "$FAKE_LOG" ]] && print -r -- runs >> "$FAKE_LOG"
          echo "gh: HTTP 403: rate limit exceeded" >&2; exit 1
        fi
        emit '[]' ;;
      cancel_then_fail)    emit '[{"conclusion":"cancelled","url":"c1"},{"conclusion":"failure","url":"f1"}]' ;;
      fail_then_cancel)    emit '[{"conclusion":"failure","url":"f1"},{"conclusion":"cancelled","url":"c1"}]' ;;
      green_after_cancel)  emit '[{"conclusion":"cancelled","url":"c1"},{"conclusion":"success","url":"s1"}]' ;;
      all_cancelled)       emit '[{"conclusion":"cancelled","url":"c1"},{"conclusion":"skipped","url":"k1"}]' ;;
      *)                   emit '[]' ;;
    esac ;;
  pr)
    case "$2" in
      checks)
        seqtok
        [[ -n "$FAKE_LOG" ]] && print -r -- "checks:$tok" >> "$FAKE_LOG"
        case "$tok" in
          error)   echo "no checks reported on the 'forge/testfix' branch" >&2; exit 1 ;;
          empty)   emit '[]' ;;
          pending) emit '[{"name":"static","state":"PENDING"}]' ;;
          failure) emit '[{"name":"static","state":"FAILURE"}]' ;;
          cancelled) emit '[{"name":"static","state":"CANCELLED"}]' ;;  # #7642: superseded rollup verdict
          *)       emit '[{"name":"static","state":"SUCCESS"}]' ;;
        esac ;;
      view)
        # #3070-faithful: gh pr view --repo X REQUIRES a positional
        # number/url/branch — inference is disabled with --repo, which is
        # exactly where the real post-merge cleanup died for both slots.
        # #3269: without --repo, gh infers the PR from the current branch —
        # that is what forge-merge's head-sha lookup now relies on.
        pos=""; skip=0; hasrepo=0
        for ((i=3; i<=$#args; i++)); do
          a="\${args[$i]}"
          if [[ $skip == 1 ]]; then skip=0; continue; fi
          case "$a" in
            --repo) skip=1; hasrepo=1 ;;
            --json|-q|--jq|-t|--template) skip=1 ;;
            -*) ;;
            *) pos="$a" ;;
          esac
        done
        if [[ -z "$pos" ]]; then
          if [[ $hasrepo == 1 ]]; then
            echo "argument required when using the --repo flag" >&2; exit 1
          fi
          pos=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
          if [[ -z "$pos" || "$pos" == "HEAD" ]]; then
            echo "no pull requests found for branch $pos" >&2; exit 1
          fi
        fi
        head=$(git -C "$FAKE_BARE" rev-parse --verify --quiet refs/heads/main)
        state=OPEN
        [[ -n "$head" && "$head" != "$FAKE_BASE" ]] && state=MERGED
        # #5713-faithful: real gh keeps the PR record — headRefOid and mergedAt —
        # after --delete-branch removed the branch. The merge-time record wins;
        # the live ref is only the pre-merge fallback (a deep delete would
        # otherwise blank the head and hide a stale same-name PR behind an
        # empty one).
        oid=""
        mat=""
        if [[ -n "$FAKE_HEAD" && -s "$FAKE_HEAD" ]]; then oid=$(cat "$FAKE_HEAD"); fi
        if [[ -z "$oid" ]]; then oid=$(git -C "$FAKE_BARE" rev-parse --verify --quiet "refs/heads/$FAKE_BRANCH"); fi
        if [[ "$state" == "MERGED" && -n "$FAKE_MERGED_AT" && -s "$FAKE_MERGED_AT" ]]; then mat=$(cat "$FAKE_MERGED_AT"); fi
        # #11319/#7267: FAKE_MERGEABLE injects mergeable into the PR record —
        # a conflicting PR answers mergeable:false and forge-merge's per-poll
        # guard must refuse before the rollup's silence reads as a dropped
        # event. Unset (every older scenario): the record stays byte-identical.
        mjson=""
        [[ -n "\${FAKE_MERGEABLE:-}" ]] && mjson=",\\"mergeable\\":\${FAKE_MERGEABLE}"
        emit "{\\"state\\":\\"$state\\",\\"headRefName\\":\\"$FAKE_BRANCH\\",\\"headRefOid\\":\\"$oid\\",\\"mergedAt\\":\\"$mat\\"$mjson}" ;;
      merge)
        [[ -n "$FAKE_LOG" ]] && print -r -- merge >> "$FAKE_LOG"
        # #7487 — log the flag when present: gh's --delete-branch local
        # bookkeeping worktree-removes whatever tree holds the head branch
        # (deleteLocalBranch's default: leg). Story P proves the merge path
        # never hands gh that authority.
        db=0
        for ((i=1; i<=$#args; i++)); do [[ "\${args[$i]}" == "--delete-branch" ]] && db=1; done
        if [[ $db == 1 && -n "$FAKE_LOG" ]]; then print -r -- deletebranch >> "$FAKE_LOG"; fi
        if [[ "$FAKE_MERGE" == "policy_once" && ! -f "$FAKE_MARKER" ]]; then
            # #11226 direction 2 — the gate refuses ONCE with #11202's exact
            # wording ("not mergeable: the base branch policy prohibits the
            # merge"); every later call runs the normal flow below.
            echo "Pull request fake/repo#1 is not mergeable: the base branch policy prohibits the merge." >&2
            [[ -n "$FAKE_MARKER" ]] && touch "$FAKE_MARKER"
            exit 1
        fi
        if [[ "$FAKE_MERGE" == "none" ]]; then
            echo "pull request is not mergeable (simulated)" >&2; exit 1
        fi
        if [[ "$FAKE_MERGE" == "nopr" ]]; then
            # #5713: no OPEN PR carries this branch (the old same-name PR is
            # already merged) — real gh's exact failure, and forge-merge falls
            # through to post with nothing shipped this session.
            echo "no pull requests found for branch '$FAKE_BRANCH'" >&2; exit 1
        fi
        git -C "$FAKE_SERVER" fetch -q origin
        # Real gh writes the PR record at merge time: headRefOid + mergedAt
        # survive --delete-branch (#5713 tie — post reads them back after the
        # branch ref is gone; scenario D's deep delete would blank the live ref).
        if [[ -n "$FAKE_HEAD" ]]; then
          git -C "$FAKE_BARE" rev-parse --verify --quiet "refs/heads/$FAKE_BRANCH" > "$FAKE_HEAD" || true
          date -u +%Y-%m-%dT%H:%M:%SZ > "$FAKE_MERGED_AT"
        fi
        git -C "$FAKE_SERVER" checkout -q -B main origin/main
        git -C "$FAKE_SERVER" merge -q --squash "origin/$FAKE_BRANCH"
        git -C "$FAKE_SERVER" commit -q -m "Squash commit of $FAKE_BRANCH"
        git -C "$FAKE_SERVER" push -q origin main
        if [[ "$FAKE_MERGE" == "full" ]]; then
            # gh's bookkeeping completed: nothing held main, so the lane could
            # switch over and the local branch could die (the #5713 fallback
            # leg — post sees no branch at all).
            git checkout -q main 2>/dev/null || true
            git branch -q -D "$FAKE_BRANCH" 2>/dev/null || true
            exit 0
        fi
        if [[ "$FAKE_DEEP" == "1" ]]; then
            # #3070 deep bite: gh got further before dying — remote branch
            # already deleted, and the lane (gh's cwd) switched onto local
            # main. That is the state both slots actually woke up in.
            git -C "$FAKE_SERVER" push -q origin --delete "$FAKE_BRANCH"
            git checkout -q main 2>/dev/null || true
            echo "fatal: gh post-merge bookkeeping failed (simulated deep cleanup)" >&2
            exit 1
        fi
        echo "fatal: 'main' is already used by worktree at '$FAKE_SQUAT'" >&2
        exit 1 ;;
      *) echo "fake gh: unhandled pr sub $2" >&2; exit 1 ;;
    esac ;;
  api)
    # #3269 — the check-runs-at-a-commit path forge-merge falls back to when
    # the pull_request rollup stays silent. FAKE_API drives the verdict, and the
    # sha taken from the path is logged so a test can prove the wrapper asked
    # about the PR's CURRENT head (never a cached sha).
    # #7642 — FAKE_API_SEQ replays the API across polls (one line per call, the
    # last token sticks): a superseded CANCELLED rollup whose live run only
    # passes on a later poll. Without a seq file, FAKE_API answers every call.
    # #11226 — the verdict consult reads TWO endpoints per consult:
    # actions/runs?head_sha= (the run EVENTS — the source is law: only a
    # pull_request run's static can satisfy the gate) and commits/<sha>/check-
    # runs (the verdicts, mapped to runs via check_suite.id). The seq token is
    # PEEKED by the runs call and POPPED by the check-runs call — one token is
    # one consult, so the per-poll replays keep their shape. The runs path logs
    # runsapi:<sha>:<tok>; the commits log line's meaning is unchanged (#9149:
    # the critic gate's graphql traffic stays out of the ordering proofs).
    apipath="$2"
    tok=\${FAKE_API:-none}
    if [[ "$apipath" == */actions/runs* ]]; then
      if [[ -n "$FAKE_API_SEQ" && -s "$FAKE_API_SEQ" ]]; then tok=$(head -n1 "$FAKE_API_SEQ"); fi
      rsha=\${apipath#*head_sha=}; rsha=\${rsha%%&*}
      [[ -n "$FAKE_LOG" ]] && print -r -- "runsapi:\${rsha}:\${tok}" >> "$FAKE_LOG"
      case "$tok" in
        dispatch_success)
          emit '{"workflow_runs":[{"id":9002,"event":"workflow_dispatch","check_suite_id":7002,"status":"completed","created_at":"2026-12-25T17:59:19Z"}]}' ;;
        none)
          emit '{"workflow_runs":[]}' ;;
        *)
          emit '{"workflow_runs":[{"id":9001,"event":"pull_request","check_suite_id":7001,"status":"completed","created_at":"2026-12-25T17:37:20Z"}]}' ;;
      esac
      exit 0
    fi
    sha=\${apipath##*/commits/}; sha=\${sha%%/*}
    if [[ -n "$FAKE_API_SEQ" && -s "$FAKE_API_SEQ" ]]; then
      tok=$(head -n1 "$FAKE_API_SEQ")
      if [[ $(wc -l < "$FAKE_API_SEQ") -gt 1 ]]; then tail -n +2 "$FAKE_API_SEQ" > "$FAKE_API_SEQ.t"; mv "$FAKE_API_SEQ.t" "$FAKE_API_SEQ"; fi
    fi
    [[ "$apipath" == */commits/* && -n "$FAKE_LOG" ]] && print -r -- "api:\${sha}:\${tok}" >> "$FAKE_LOG"
    case "$tok" in
      success) emit '{"check_runs":[{"name":"scope","status":"completed","conclusion":"success","check_suite":{"id":7001}},{"name":"static","status":"completed","conclusion":"success","check_suite":{"id":7001}}]}' ;;
      failure) emit '{"check_runs":[{"name":"static","status":"completed","conclusion":"failure","check_suite":{"id":7001}}]}' ;;
      pending) emit '{"check_runs":[{"name":"static","status":"in_progress","check_suite":{"id":7001}}]}' ;;
      # #7642 — the superseded shape: the list puts the NEWEST run FIRST (the
      # order that made the old "| last" read the superseded entry). #11226:
      # both runs are the PR's OWN suite — the newer static is the PR run's
      # RERUN (a rerun reuses the run and its suite; the newer check-run
      # decides). A dispatch-run success is its own token (dispatch_success).
      superseded_success)
        emit '{"check_runs":[{"name":"static","status":"completed","conclusion":"success","created_at":"2026-12-15T09:20:00Z","started_at":"2026-12-15T09:20:04Z","check_suite":{"id":7001}},{"name":"static","status":"completed","conclusion":"cancelled","created_at":"2026-12-15T09:00:00Z","started_at":"2026-12-15T09:00:02Z","check_suite":{"id":7001}}]}' ;;
      superseded_cancelled)
        # newest still dead while an OLDER run passed: the consult must refuse —
        # "| last" over this list would have merged the superseded SUCCESS.
        emit '{"check_runs":[{"name":"static","status":"completed","conclusion":"cancelled","created_at":"2026-12-15T09:20:00Z","started_at":"2026-12-15T09:20:04Z","check_suite":{"id":7001}},{"name":"static","status":"completed","conclusion":"success","created_at":"2026-12-15T09:00:00Z","started_at":"2026-12-15T09:00:02Z","check_suite":{"id":7001}}]}' ;;
      superseded_live)
        # newest in progress (the PR run's rerun), older superseded: keep waiting.
        emit '{"check_runs":[{"name":"static","status":"in_progress","created_at":"2026-12-15T09:20:00Z","started_at":"2026-12-15T09:20:04Z","check_suite":{"id":7001}},{"name":"static","status":"completed","conclusion":"cancelled","created_at":"2026-12-15T09:00:00Z","started_at":"2026-12-15T09:00:02Z","check_suite":{"id":7001}}]}' ;;
      # #11226 — the #11202 shape: the only static at the sha is a
      # workflow_dispatch run's SUCCESS. The gate evaluates the PR's OWN suite;
      # this verdict is advisory and must never merge.
      dispatch_success)
        emit '{"check_runs":[{"name":"static","status":"completed","conclusion":"success","created_at":"2026-12-25T17:59:50Z","started_at":"2026-12-25T17:59:50Z","check_suite":{"id":7002}}]}' ;;
      *)       emit '{"check_runs":[]}' ;;
    esac ;;
  *) echo "fake gh: unhandled: $*" >&2; exit 1 ;;
esac
`;

function buildSandbox(tag, { dirtySquat = false, merge = 'trap', withSquat = true, deep = false,
    checks = null, poll = null, waitTimeout = null, api = null, apiSeq = null, mergeable = null } = {}) {
    // realpath the root: macOS /var -> /private/var, and git prints the resolved
    // worktree paths; HOME is sandboxed so zsh's ~/.zshenv cannot prepend
    // homebrew and shadow the fake gh (real gh answering "fake/repo" = silence).
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `mergecheck-${tag}-`)));
    const env = { ...GITCFG, HOME: root };
    const origin = path.join(root, 'origin.git');
    fs.mkdirSync(origin);
    if (git(['init', '-q', '--bare', '-b', 'main', origin], root, env).status !== 0) throw new Error('bare init failed');
    const plumb = path.join(root, 'plumb');
    if (git(['clone', '-q', origin, 'plumb'], root, env).status !== 0) throw new Error('clone failed');
    fs.writeFileSync(path.join(plumb, 'README.md'), '# mini arcade\n');
    fs.mkdirSync(path.join(plumb, 'scripts', 'lib'), { recursive: true });
    fs.copyFileSync(path.join(SRC, 'scripts', 'main-ok.sh'), path.join(plumb, 'scripts', 'main-ok.sh'));
    fs.copyFileSync(path.join(SRC, 'scripts', 'forge-merge.sh'), path.join(plumb, 'scripts', 'forge-merge.sh'));
    fs.copyFileSync(path.join(SRC, 'scripts', 'lib', 'mergeclean.mjs'), path.join(plumb, 'scripts', 'lib', 'mergeclean.mjs'));
    fs.copyFileSync(path.join(SRC, 'scripts', 'lib', 'plumbguard.mjs'), path.join(plumb, 'scripts', 'lib', 'plumbguard.mjs'));
    // #7837: the critic gate is fail-closed on forge-merge — the sandbox must
    // carry it or every merge scenario dies on the existence check (the fake
    // gh answers a label-less PR view, so the gate SKIPs, exit 0).
    fs.copyFileSync(path.join(SRC, 'scripts', 'lib', 'criticgate.mjs'), path.join(plumb, 'scripts', 'lib', 'criticgate.mjs'));
    // #8462: the gate's artifact proof is a leaf module — the sandbox must
    // carry it or the gate dies on its own import (forge-merge runs it on
    // every merge scenario).
    fs.copyFileSync(path.join(SRC, 'scripts', 'lib', 'zerocall.mjs'), path.join(plumb, 'scripts', 'lib', 'zerocall.mjs'));
    // #8459: the gate's automated-evidence verification (evidence.mjs) and the
    // slice-meta parser it reads with (squadplan.mjs) — same leaf shape, same
    // fail-closed import law.
    fs.copyFileSync(path.join(SRC, 'scripts', 'lib', 'evidence.mjs'), path.join(plumb, 'scripts', 'lib', 'evidence.mjs'));
    fs.copyFileSync(path.join(SRC, 'scripts', 'lib', 'squadplan.mjs'), path.join(plumb, 'scripts', 'lib', 'squadplan.mjs'));
    // #7928: the unpushed-work witness — same fail-closed shape.
    fs.copyFileSync(path.join(SRC, 'scripts', 'lib', 'unpushed.mjs'), path.join(plumb, 'scripts', 'lib', 'unpushed.mjs'));
    git(['add', '-A'], plumb, env); git(['commit', '-qm', 'seed'], plumb, env);
    git(['push', '-q', 'origin', 'main'], plumb, env);
    const base = git(['rev-parse', 'HEAD'], plumb, env).stdout.trim();
    fs.writeFileSync(path.join(plumb, 'game.js'), 'const fix = 1; // squash-me\n');
    git(['checkout', '-q', '-b', 'forge/testfix'], plumb, env);
    git(['add', '-A'], plumb, env); git(['commit', '-qm', 'the fix'], plumb, env);
    git(['push', '-q', '-u', 'origin', 'forge/testfix'], plumb, env);
    git(['checkout', '-q', '--detach', 'origin/main'], plumb, env); // plumbing detached (the law)
    const lane = path.join(root, 'lane');
    const squat = path.join(root, 'squat');
    if (git(['worktree', 'add', '-q', lane, 'forge/testfix'], plumb, env).status !== 0) throw new Error('lane worktree failed');
    if (withSquat) git(['worktree', 'add', '-q', squat, 'main'], plumb, env);
    if (dirtySquat) fs.writeFileSync(path.join(squat, 'wip.txt'), 'another lane\'s live work\n');
    fs.mkdirSync(path.join(root, 'bin'));
    fs.writeFileSync(path.join(root, 'bin', 'gh'), FAKE_GH);
    fs.chmodSync(path.join(root, 'bin', 'gh'), 0o755);
    git(['clone', '-q', origin, 'server'], root, env);
    env.FAKE_BARE = origin; env.FAKE_SERVER = path.join(root, 'server');
    env.FAKE_BASE = base; env.FAKE_SQUAT = squat; env.FAKE_MERGE = merge;
    env.FAKE_LOG = path.join(root, 'ghlog.txt');   // ordered log of gh calls (#3120)
    env.FAKE_MARKER = path.join(root, 'policy-done.txt'); // #11226: one-shot policy-refusal marker (FAKE_MERGE=policy_once)
    env.FAKE_HEAD = path.join(root, 'fake-head.txt');           // PR record: head sha at merge time (#5713)
    env.FAKE_MERGED_AT = path.join(root, 'fake-merged-at.txt'); // PR record: merge time (#5713)
    if (checks) { env.FAKE_SEQ = path.join(root, 'seq.txt'); fs.writeFileSync(env.FAKE_SEQ, checks.join('\n') + '\n'); }
    if (api) env.FAKE_API = api;   // #3269: what the check-runs API answers at the head sha
    if (apiSeq) { env.FAKE_API_SEQ = path.join(root, 'api-seq.txt'); fs.writeFileSync(env.FAKE_API_SEQ, apiSeq.join('\n') + '\n'); }   // #7642: per-poll API verdicts
    if (mergeable != null) env.FAKE_MERGEABLE = String(mergeable);   // #11319/#7267: what the PR record answers for mergeable
    if (poll != null) env.MERGE_POLL = String(poll);
    if (waitTimeout != null) env.MERGE_WAIT_TIMEOUT = String(waitTimeout);
    env.PATH = `${path.join(root, 'bin')}:${process.env.PATH}`;
    return { root, env, origin, plumb, lane, squat, base };
}

const remoteHeads = s => git(['ls-remote', '--heads', 'origin'], s.plumb, s.env).stdout;

// #5713 era-1: an OLD PR on the same branch name merges server-side and its
// branch is deleted — but the server keeps the PR record (head sha + merge
// time), exactly like real gh does after --delete-branch. Era-2 lanes then
// reuse the name with work that was never pushed.
function stalePrEra(s) {
    // buildSandbox returns no `server` key — the env path IS the sandbox's own
    // clone. Never guess: an undefined cwd runs surgery in the HOST repo.
    const server = s.env.FAKE_SERVER;
    const must = (label, r) => {
        if (r.status !== 0) throw new Error(`stalePrEra: ${label} failed (${r.status}): ${(r.stderr || r.stdout || '').trim().slice(0, 200)}`);
    };
    const fixSha = git(['rev-parse', 'forge/testfix'], s.lane, s.env).stdout.trim();
    must('fetch', git(['fetch', '-q', 'origin'], server, s.env));
    must('checkout', git(['checkout', '-q', '-B', 'main', 'origin/main'], server, s.env));
    must('squash-merge', git(['merge', '-q', '--squash', 'origin/forge/testfix'], server, s.env));
    must('commit', git(['commit', '-qm', 'Squash commit of the old PR'], server, s.env));
    must('push main', git(['push', '-q', 'origin', 'main'], server, s.env));
    must('delete branch', git(['push', '-q', 'origin', '--delete', 'forge/testfix'], server, s.env));
    fs.writeFileSync(s.env.FAKE_HEAD, fixSha + '\n');
    fs.writeFileSync(s.env.FAKE_MERGED_AT, '2026-12-07T12:00:00Z\n'); // merged days ago
}

// /bin/zsh is the sandbox's shell (the scripts under proof carry #!/bin/zsh).
// GitHub runners have none — same skip-green pattern watchrespawncheck (#2278)
// documents: this proof is Studio-side law and rides the Studio nightly.
// #3735: scenarios live in main() so plumbingcheck can import the sandbox
// builder + fake gh above without replaying this suite as a side effect.
export { GITCFG, FAKE_GH, buildSandbox };
function main() {
if (spawnSync('/bin/zsh', ['--version'], { encoding: 'utf8' }).status !== 0) {
    console.log('SKIP — /bin/zsh missing (GitHub runners): #3013 replay is proven where zsh lives (the Studio nightly), not faked here')
    process.exit(0)
}

say('A — clean main-squat, trap merge: cleanup completes');
{
    const s = buildSandbox('clean');
    let r = run('node', [path.join(s.lane, 'scripts', 'lib', 'mergeclean.mjs'), 'warn-squats'], s.lane, s.env);
    ok(r.status === 0 && r.stdout.includes(s.squat) && r.stdout.includes('clean'), 'lib names the clean squat (exit 0, advisory)');
    r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'main-ok.sh')], s.lane, s.env);
    ok(r.status === 0 && r.stdout.includes('WARN') && r.stdout.includes(s.squat), 'main-ok.sh preflight warns about the squat');
    r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    ok(r.status === 0, `wrapper exits 0 despite gh's trap exit (got ${r.status})`);
    ok(r.stdout.includes('MERGED (server truth)'), 'wrapper trusts PR state, not gh exit');
    ok(!remoteHeads(s).includes('forge/testfix'), 'remote branch deleted (step gh skipped)');
    ok(!git(['worktree', 'list'], s.plumb, s.env).stdout.includes('[main]'), 'main checked out nowhere (law holds after reap)');
    const laneHead = git(['rev-parse', 'HEAD'], s.lane, s.env).stdout.trim();
    const originMain = git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim();
    const laneDetach = git(['symbolic-ref', '-q', 'HEAD'], s.lane, s.env).status !== 0;
    ok(laneDetach, 'lane left detached (no branch to hold after merge)');
    ok(laneHead === originMain && originMain !== s.base, `lane detached AT origin/main (${originMain.slice(0, 7)}) and main moved (was ${s.base.slice(0, 7)})`);
    ok(git(['ls-tree', '--name-only', 'origin/main'], s.plumb, s.env).stdout.includes('game.js'), 'origin/main carries the squash commit content');
    ok(!git(['rev-parse', '--verify', '--quiet', 'refs/heads/forge/testfix'], s.plumb, s.env).stdout.trim(), 'local branch deleted');
    ok(!fs.existsSync(s.squat), 'clean squat reaped');
    ok(!git(['worktree', 'list', '--porcelain'], s.plumb, s.env).stdout.includes(s.squat), 'worktree list no longer shows the squat');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('B — dirty main-squat: never destroyed, merge cleanup still completes');
{
    const s = buildSandbox('dirty', { dirtySquat: true });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    ok(r.status === 0, `wrapper exits 0 (got ${r.status})`);
    ok(r.stdout.includes('DIRTY'), 'dirty squat named DIRTY');
    ok(fs.existsSync(path.join(s.squat, 'wip.txt')), "dirty squat's work untouched");
    ok(fs.existsSync(s.squat), 'dirty squat left in place (no --force)');
    ok(!remoteHeads(s).includes('forge/testfix'), 'remote branch still deleted');
    ok(git(['symbolic-ref', '-q', 'HEAD'], s.lane, s.env).status !== 0, 'lane detached anyway');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('C — nothing merged: fail loudly, touch nothing');
{
    const s = buildSandbox('nope', { merge: 'none', dirtySquat: true });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    ok(r.status !== 0, `wrapper exits non-zero (got ${r.status})`);
    ok(r.stderr.includes('nothing merged') || r.stdout.includes('nothing merged'), 'says why: PR state OPEN');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    ok(git(['branch', '--list', 'forge/testfix'], s.plumb, s.env).stdout.includes('forge/testfix'), 'local branch untouched');
    ok(git(['symbolic-ref', '--short', 'HEAD'], s.lane, s.env).stdout.trim() === 'forge/testfix', 'lane still on its branch');
    ok(fs.existsSync(path.join(s.squat, 'wip.txt')), 'dirty squat untouched (no un-merge, no destroy)');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('D — deep half-cleanup (#3070): lane parked on local main, remote branch already gone');
{
    // The state both builder slots woke in on 2026-11-23: gh merged, deleted
    // the remote branch and switched the lane onto local `main`, then died
    // mid-bookkeeping. The old number-less `gh pr view --repo` could not
    // resolve anything from that context and abandoned the whole cleanup.
    const s = buildSandbox('deep', { withSquat: false, deep: true });
    let r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    ok(r.status === 0, `wrapper exits 0 despite the deep half-cleanup (got ${r.status})`);
    ok(r.stdout.includes('MERGED (server truth)'), 'PR resolved explicitly by branch, not by the corrupted cwd');
    ok(!remoteHeads(s).includes('forge/testfix'), 'remote branch gone (gh deleted it; step still verified)');
    ok(git(['symbolic-ref', '-q', 'HEAD'], s.lane, s.env).status !== 0, 'lane re-detached off local main');
    ok(git(['rev-parse', 'HEAD'], s.lane, s.env).stdout.trim()
        === git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim(), 'lane detached AT origin/main');
    ok(!git(['branch', '--list', 'main'], s.plumb, s.env).stdout.trim(), 'stray local main swept (documented manual finish automated)');
    ok(!git(['rev-parse', '--verify', '--quiet', 'refs/heads/forge/testfix'], s.plumb, s.env).stdout.trim(), 'local branch deleted');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('E — forge-merge refuses to run from a lane parked on main (#3070 guard)');
{
    const s = buildSandbox('onmain', { withSquat: false });
    git(['checkout', '-q', 'main'], s.lane, s.env);
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    ok(r.status !== 0 && (r.stderr + r.stdout).includes('not a PR branch'), 'says why, exits non-zero');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote untouched');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('F — "no checks reported" is WAIT, not merge (#3120): CI catches up, merge fires only after SUCCESS');
{
    // The #3116 bite, replayed: forge-merge fired seconds after a push, gh
    // exited non-zero ("no checks reported"), the old `while s=$(...)` read
    // that as loop-over and merged unverified. The call log makes the ordering
    // proof: a fall-through would log `merge` before any checks:success.
    const s = buildSandbox('late', { withSquat: false, poll: 1,
        checks: ['error', 'error', 'empty', 'pending', 'success'] });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status === 0, `wrapper exits 0 once static verifies (got ${r.status})`);
    ok(log[0] === 'checks:error' && log[1] === 'checks:error', 'polled on through "no checks reported" (no early merge)');
    ok(log.includes('checks:empty') && log.includes('checks:pending'), 'polled on through empty list and PENDING');
    ok(log.includes('checks:success') && log.indexOf('merge') > log.lastIndexOf('checks'),
        'merge fired only after static reported SUCCESS');
    ok(r.stdout.includes('MERGED (server truth)'), 'normal merge path still completes once verified');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('G — checks never report: refuse to merge unverified, touch nothing (#3120)');
{
    const s = buildSandbox('never', { checks: ['error'], poll: 1, waitTimeout: 3 });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `wrapper exits non-zero when static never reports (got ${r.status})`);
    ok((r.stderr + r.stdout).includes('unverified'), 'says why: refusing to merge unverified');
    ok(log.some(l => l.startsWith('api:')), '#3269: the check-runs fallback was consulted before refusing');
    ok(!log.includes('merge'), 'gh pr merge never fired');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    ok(git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim() === s.base, 'origin/main untouched');
    ok(git(['symbolic-ref', '--short', 'HEAD'], s.lane, s.env).stdout.trim() === 'forge/testfix', 'lane still on its branch');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('H — static FAILURE refuses the merge (red never merges, reported or not)');
{
    const s = buildSandbox('red', { checks: ['failure'], poll: 1 });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `wrapper exits non-zero (got ${r.status})`);
    ok(!log.includes('merge'), 'gh pr merge never fired');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('I — dropped pull_request event (#3269): rollup stays silent, the check-runs API at the head SHA verifies');
{
    // Slot b, 2026-11-25: three PRs on two refs got no pull_request run at all
    // (`gh pr checks` = nothing) while CI passed `static` at the same head SHA;
    // dispatch check-runs are invisible to the rollup, so the #3120 law froze
    // the merge. The fallback reads the verdict off the API — #11226: from the
    // PR's OWN suite (the sandbox's pull_request run 9001 / suite 7001); a
    // dispatch-only success is scenario X and must NOT merge.
    const s = buildSandbox('dropped', { withSquat: false, poll: 1, checks: ['error', 'empty'], api: 'success' });
    // Resolve the expected head BEFORE merging: post-merge cleanup prunes the
    // branch's remote-tracking ref out of the shared git dir (#3013).
    const head = git(['rev-parse', 'origin/forge/testfix'], s.plumb, s.env).stdout.trim();
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status === 0, `wrapper merges on the API verdict (got ${r.status})`);
    ok(log.some(l => l === `api:${head}:success`), 'fallback asked check-runs about the CURRENT head sha');
    ok(log.indexOf('merge') > log.findIndex(l => l === `api:${head}:success`), 'merge fired only after the API said success');
    ok((r.stdout + r.stderr).includes('#3269 fallback'), 'the log names where the verdict came from');
    ok(r.stdout.includes('MERGED (server truth)'), 'normal post-merge cleanup still completes');
    ok(!remoteHeads(s).includes('forge/testfix'), 'remote branch deleted');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('J — the API fallback cannot smuggle a red through (#3269): a failure conclusion refuses');
{
    const s = buildSandbox('apired', { withSquat: false, poll: 1, checks: ['error', 'empty'], api: 'failure' });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `wrapper exits non-zero (got ${r.status})`);
    ok(!log.includes('merge'), 'gh pr merge never fired');
    ok((r.stdout + r.stderr).includes('#3269 fallback'), 'says the verdict came from the API');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    ok(git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim() === s.base, 'origin/main untouched');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('K — #4280 main-ok.sh reads the last DECIDED nightly verdict, not the newest row');
{
    // The freeze bypass, replayed: a fresh dispatch superseded the in-progress
    // nightly, so the newest completed row was `cancelled` while the last real
    // verdict was `failure`. The old `--limit 1` read answered "main ok" and three
    // PRs merged. main-ok.sh must instead skip non-verdict runs to the last
    // deciding one.
    const s = buildSandbox('verdict', { withSquat: false });
    const mainokp = path.join(s.lane, 'scripts', 'main-ok.sh');
    let r = run('/bin/zsh', [mainokp], s.lane, { ...s.env, FAKE_RUNS: 'cancel_then_fail' });
    ok(r.status === 1 && (r.stdout + r.stderr).includes('MAIN RED'),
       `newest cancelled masking a prior failure stays RED (#4280; got ${r.status})`);
    r = run('/bin/zsh', [mainokp], s.lane, { ...s.env, FAKE_RUNS: 'fail_then_cancel' });
    ok(r.status === 1 && (r.stdout + r.stderr).includes('MAIN RED'),
       `failure under a newer cancelled run still RED (got ${r.status})`);
    r = run('/bin/zsh', [mainokp], s.lane, { ...s.env, FAKE_RUNS: 'green_after_cancel' });
    ok(r.status === 0 && r.stdout.includes('main ok'),
       `a real green clears the freeze despite a newer cancelled row (#1358; got ${r.status})`);
    r = run('/bin/zsh', [mainokp], s.lane, { ...s.env, FAKE_RUNS: 'all_cancelled' });
    ok(r.status === 0, `cancelled/skipped-only never wedges merges (#1358; got ${r.status})`);
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('L — #4977 gh transport error fails the freeze CLOSED (a 403 must not lift it)');
{
    // The live bite, replayed: the gh API rate-limited (HTTP 403), `gh run list`
    // exited 1 printing nothing, and the old `2>/dev/null | jq` pipeline read the
    // silence as "nightly has not run yet" — rc 0, freeze lifted over a red main.
    const s = buildSandbox('runserror', { withSquat: false });
    const mainokp = path.join(s.lane, 'scripts', 'main-ok.sh');
    const env = { ...s.env, FAKE_RUNS: 'runs_error', MAIN_OK_RETRY_DELAY: '0' };
    let r = run('/bin/zsh', [mainokp], s.lane, env);
    ok(r.status === 1 && (r.stdout + r.stderr).includes('MAIN UNKNOWN'),
       `gh read failure exits 1 as MAIN UNKNOWN — the freeze is not lifted (#4977; got ${r.status})`);
    const runs = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n').filter(l => l === 'runs');
    ok(runs.length === 2, `one retry then fail closed — exactly 2 nightly reads logged (got ${runs.length})`);
    // the merge path inherits the hole: forge-merge calls main-ok first, so the
    // unknown verdict must stop it before any gh merge traffic.
    r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `forge-merge refuses on the unreadable verdict (got ${r.status})`);
    ok(!log.includes('merge'), 'gh pr merge never fired');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    // the advisory read fails closed as a WARNING, not a wedge: nightly clean-
    // empty, heist transport-fails → "never ran" + "verdict unreadable", exit 0.
    r = run('/bin/zsh', [mainokp], s.lane, { ...s.env, FAKE_RUNS: 'heist_error', MAIN_OK_RETRY_DELAY: '0' });
    ok(r.status === 0 && r.stdout.includes('verdict unreadable'),
       `unreadable advisory warns instead of wedging the merge (got ${r.status})`);
    ok(r.stdout.includes('has not run yet'), 'nightly empty + exit 0 still reads "never ran" — the retry invents no verdict');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('M — #5713 replay: a stale same-name merged PR must not pass as this session\'s');
{
    // The 2026-12-09 QA-lane incident: the lane committed nothing (its work
    // sat uncommitted), ran forge-merge on a branch name an old merged PR
    // (#5212's shape) also carried, and mergeclean declared that old PR
    // "MERGED (server truth)" and cleaned the lane up over it.
    const s = buildSandbox('stale', { withSquat: false, merge: 'nopr' });
    stalePrEra(s);
    // Era 2: the reused branch name sits at base with the lane's real work
    // uncommitted — nothing about it was ever pushed.
    git(['reset', '--hard', s.base], s.lane, s.env);
    fs.writeFileSync(path.join(s.lane, 'unshipped.txt'), "the lane's real work — never committed\n");
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `forge-merge refuses on the stale PR (got ${r.status})`);
    ok((r.stderr + r.stdout).includes('#5713'), 'the refusal names the stale-PR trap');
    ok(log.includes('merge'), 'the merge was attempted (and failed — no open PR)');
    ok(git(['branch', '--show-current'], s.lane, s.env).stdout.trim() === 'forge/testfix', 'lane still on its branch');
    ok(git(['rev-parse', 'forge/testfix'], s.lane, s.env).stdout.trim() === s.base, 'branch tip untouched');
    ok(fs.existsSync(path.join(s.lane, 'unshipped.txt')), "the lane's unshipped work survives");
    ok(!remoteHeads(s).includes('forge/testfix'), 'nothing pushed on the lane\'s behalf');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('N — gh\'s cleanup fully succeeds (no squat): post still recognises the merge, exits 0');
{
    // The flow #3013 never showed: with nothing holding main, gh switches the
    // lane onto main and deletes the branch itself. At post time the branch —
    // and the tip tie — is gone; only the fresh mergedAt proves this session's
    // merge (#5713 tie, fallback leg). The residual steps still run.
    const s = buildSandbox('full', { withSquat: false, merge: 'full' });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    ok(r.status === 0, `wrapper exits 0 on the full-success flow (got ${r.status})`);
    ok(r.stdout.includes('MERGED (server truth)'), 'post recognises the merge via the fresh mergedAt');
    ok(!remoteHeads(s).includes('forge/testfix'), 'remote branch gone');
    ok(git(['symbolic-ref', '-q', 'HEAD'], s.lane, s.env).status !== 0, 'lane re-detached');
    ok(git(['rev-parse', 'HEAD'], s.lane, s.env).stdout.trim()
        === git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim(), 'lane detached AT origin/main');
    ok(!git(['rev-parse', '--verify', '--quiet', 'refs/heads/forge/testfix'], s.plumb, s.env).stdout.trim(), 'local branch gone');
    ok(!git(['branch', '--list', 'main'], s.plumb, s.env).stdout.trim(), 'stray local main swept');
    ok(git(['ls-tree', '--name-only', 'origin/main'], s.plumb, s.env).stdout.includes('game.js'), 'the squash landed');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('O — #5713 fallback leg stays shut: branch gone + a stale mergedAt still refuses');
{
    const s = buildSandbox('stalegone', { withSquat: false, merge: 'nopr' });
    stalePrEra(s);
    // The lane's branch is already gone (deleted by hand, or by an earlier
    // cleanup): the tip tie cannot run, and the record says merged days ago.
    git(['checkout', '-q', '--detach', 'origin/main'], s.lane, s.env);
    git(['branch', '-D', 'forge/testfix'], s.lane, s.env);
    const r = run('node', [path.join(s.lane, 'scripts', 'lib', 'mergeclean.mjs'), 'post', 'forge/testfix'], s.lane, s.env);
    ok(r.status === 2, `post refuses the unprovable merge (got ${r.status})`);
    ok((r.stderr + r.stdout).includes('#5713'), 'the refusal names the trap');
    ok(git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim() === s.base,
        'origin/main untouched — no cleanup ran over the stale record');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('P — #7487: gh never gets --delete-branch; a worktree holding the merged branch is named, never destroyed');
{
    // Phase 1 — the invocation shape. gh's --delete-branch local bookkeeping is
    // the worktree-destroying actor in the ecosystem: deleteLocalBranch's
    // default: leg runs `git worktree remove` on whatever worktree holds the
    // head branch, and git's dirt test is the only thing between it and a live
    // lane's uncommitted work (#7487: another lane's tree, destroyed). The
    // merge path must never hand gh that authority — the flag never appears,
    // and mergeclean post still completes every cleanup step.
    const s = buildSandbox('p7487flag', { withSquat: false });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    ok(r.status === 0, `wrapper exits 0 (got ${r.status})`);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8');
    ok(log.includes('merge'), 'the merge fired');
    ok(!log.includes('deletebranch'), 'gh pr merge never carried --delete-branch (#7487)');
    ok(!remoteHeads(s).includes('forge/testfix'), 'remote branch deleted by post, not gh');
    ok(git(['symbolic-ref', '-q', 'HEAD'], s.lane, s.env).status !== 0, 'lane detached');
    ok(!git(['rev-parse', '--verify', '--quiet', 'refs/heads/forge/testfix'], s.plumb, s.env).stdout.trim(),
        'local branch deleted by post');
    fs.rmSync(s.root, { recursive: true, force: true });

    // Phase 2 — the incident shape: a DIFFERENT lane's worktree holds the
    // merged branch, dirty ("the next slice, built but not yet committed").
    // post must name it and leave it in place — never destroyed — while the
    // rest of the cleanup still completes.
    const s2 = buildSandbox('p7487held', { withSquat: false });
    run('gh', ['pr', 'merge', '--squash'], s2.lane, s2.env); // server-side merge lands (the trap exit is fine)
    git(['checkout', '-q', '--detach', 'origin/main'], s2.lane, s2.env); // the lane lets go
    const held = path.join(s2.root, 'otherlane');
    if (git(['worktree', 'add', '-q', held, 'forge/testfix'], s2.plumb, s2.env).status !== 0) throw new Error('held worktree failed');
    fs.writeFileSync(path.join(held, 'slice-next.js'), 'built, not yet committed\n');
    fs.appendFileSync(path.join(held, 'README.md'), 'more design notes\n');
    const r2 = run('node', [path.join(s2.lane, 'scripts', 'lib', 'mergeclean.mjs'), 'post', 'forge/testfix'], s2.lane, s2.env);
    const out2 = r2.stdout + r2.stderr;
    ok(r2.status === 0, `post completes the merge cleanup anyway (got ${r2.status})`);
    ok(out2.includes(held) && out2.includes('#7487') && out2.includes('never destroyed'),
        'the holding worktree is NAMED — left in place, never destroyed (#7487)');
    ok(fs.existsSync(path.join(held, 'slice-next.js')), "the held worktree's uncommitted work survives");
    ok(fs.readFileSync(path.join(held, 'README.md'), 'utf8').includes('more design notes'), 'its edits survive too');
    ok(git(['branch', '--list', 'forge/testfix'], s2.plumb, s2.env).stdout.includes('forge/testfix'),
        'the branch stays alive for the worktree that holds it');
    ok(!remoteHeads(s2).includes('forge/testfix'), 'remote branch still deleted');
    fs.rmSync(s2.root, { recursive: true, force: true });
}

say('Q — superseded CANCELLED rollup (#7642): the newest PR-SUITE static decides (#11226), merge fires on its SUCCESS');
{
    // The #7642 wedge, replayed under #11226's law: the rollup answers
    // CANCELLED (an older PR-suite static was superseded), while the PR's own
    // suite carries a NEWER passing static — the rerun of the PR run (a rerun
    // reuses the run and its suite; the sandbox lists the newest FIRST, the
    // order that made the old `| last` read the superseded entry). The old
    // code refused at the rollup verdict and never merged; the fix consults
    // the API and takes the newest PR-SUITE static. A dispatch-run success is
    // scenario Y — it never merges here.
    const s = buildSandbox('cancelled', { withSquat: false, poll: 1, checks: ['cancelled'], api: 'superseded_success' });
    // Resolve the expected head BEFORE merging: post-merge cleanup prunes the
    // branch's remote-tracking ref out of the shared git dir (#3013).
    const head = git(['rev-parse', 'origin/forge/testfix'], s.plumb, s.env).stdout.trim();
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status === 0, `wrapper merges on the newest API verdict (got ${r.status})`);
    ok(log.includes('checks:cancelled'), 'the rollup answered CANCELLED (the wedge shape)');
    ok(log.some(l => l === `api:${head}:superseded_success`), 'the fix asked check-runs about the CURRENT head sha');
    ok(log.indexOf('merge') > log.findIndex(l => l === `api:${head}:superseded_success`), 'merge fired only after the API said success');
    ok((r.stdout + r.stderr).includes('#7642'), 'the log names the #7642 consult');
    ok(r.stdout.includes('MERGED (server truth)'), 'normal post-merge cleanup still completes');
    ok(!remoteHeads(s).includes('forge/testfix'), 'remote branch deleted');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('R — superseded CANCELLED rollup (#7642): the newest API run still dead refuses — the consult cannot smuggle red through');
{
    // The guard: CANCELLED at the rollup AND at the API's newest run means the
    // verdict is genuinely dead (nothing superseded it) — #3120's refusal
    // stands, now with the API consulted first so a live newer run is never
    // refused blind.
    const s = buildSandbox('canceldead', { withSquat: false, poll: 1, checks: ['cancelled'], api: 'superseded_cancelled' });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `wrapper exits non-zero (got ${r.status})`);
    ok((r.stdout + r.stderr).includes('#7642'), 'the refusal names the #7642 consult');
    ok(!log.includes('merge'), 'gh pr merge never fired');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    ok(git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim() === s.base, 'origin/main untouched');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('S — superseded CANCELLED rollup (#7642): a live dispatch run restarts the clock and re-queries; SUCCESS then merges');
{
    // The incident's timeline: rollup CANCELLED, the API's newest PR-suite
    // static in_progress (the PR run's rerun), and only a later poll sees it
    // pass. The fix must neither refuse on the superseded verdict nor merge
    // blind — it re-queries every poll and fires once the newest PR-suite run
    // succeeds.
    const s = buildSandbox('canlive', { withSquat: false, poll: 1, waitTimeout: 3,
        checks: ['cancelled'], apiSeq: ['superseded_live', 'superseded_live', 'superseded_success'] });
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    const apis = log.filter(l => l.startsWith('api:'));
    ok(r.status === 0, `wrapper merges once the live run passes (got ${r.status})`);
    // Crash-proof: an empty api log must FAIL, not throw (a wrapper that never
    // consults the API owes us clean assertion failures, not a stack trace).
    const firstApi = apis[0] || '';
    const lastApi = apis[apis.length - 1] || '';
    ok(apis.length >= 3 && firstApi.endsWith(':superseded_live'), 're-queried the API every poll while the run was live');
    ok(lastApi.endsWith(':superseded_success'), 'the final poll got the SUCCESS verdict');
    ok(lastApi !== '' && log.indexOf('merge') > log.indexOf(lastApi), 'merge fired only after the newest verdict was SUCCESS');
    ok(r.stdout.includes('MERGED (server truth)'), 'normal post-merge cleanup still completes');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('T — the silence fallback sorts too (#7642): newest CANCELLED over an older SUCCESS refuses');
{
    // The ordering trap the old fallback carried: the API list puts the newest
    // run first, so `| last` read the SUPERSEDED entry — here an older SUCCESS
    // that would have merged over a dead newest verdict. The created_at sort
    // fixes both call sites; this case pins the #3269 fallback leg.
    const s = buildSandbox('cancelorder', { withSquat: false, poll: 1, checks: ['error', 'empty'], api: 'superseded_cancelled' });
    const head = git(['rev-parse', 'origin/forge/testfix'], s.plumb, s.env).stdout.trim();
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `wrapper exits non-zero (got ${r.status})`);
    ok(log.some(l => l === `api:${head}:superseded_cancelled`), 'the fallback consulted the API at the head sha');
    ok(!log.includes('merge'), 'the superseded older SUCCESS never merged (gh pr merge never fired)');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('U — #7928: the lane carries an UNPUSHED commit at merge time — the witness refuses before any traffic');
{
    // The #7928 shape, self leg: a merge fired over work the PR does not carry
    // ships a branch that is not what is on disk (#5713's post-merge tie,
    // moved to where it can still prevent the merge). The refusal must land
    // BEFORE reap/main-ok/merge — no gh traffic at all.
    const s = buildSandbox('unpushed', { withSquat: false });
    fs.writeFileSync(path.join(s.lane, 'extra.js'), 'a fix committed but never pushed\n');
    git(['add', '-A'], s.lane, s.env);
    git(['commit', '-qm', 'the unpushed fix'], s.lane, s.env);
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim() : '';
    ok(r.status !== 0, `forge-merge refuses on the unpushed commit (got ${r.status})`);
    ok((r.stderr + r.stdout).includes('#7928'), 'the refusal names the witness');
    ok((r.stderr + r.stdout).includes('unpushed'), 'the refusal says why: unpushed commits');
    ok(!log.includes('merge'), 'gh pr merge never fired (refusal is pre-traffic)');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    ok(git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim() === s.base, 'origin/main untouched');
    ok(fs.existsSync(path.join(s.lane, 'extra.js')), 'the unpushed work survives');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('V — #7928: the lane carries UNCOMMITTED tracked work at merge time — refused, step 4 law (commit first)');
{
    const s = buildSandbox('dirtyself', { withSquat: false });
    fs.appendFileSync(path.join(s.lane, 'game.js'), '// half-finished, never committed\n');
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim() : '';
    ok(r.status !== 0, `forge-merge refuses on the dirty tree (got ${r.status})`);
    ok((r.stderr + r.stdout).includes('#7928'), 'the refusal names the witness');
    ok(!log.includes('merge'), 'gh pr merge never fired');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    ok(fs.readFileSync(path.join(s.lane, 'game.js'), 'utf8').includes('half-finished'), 'the uncommitted work survives');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('W — #7928 witness unit: the pure decision, pinned without git');
{
    const H = (path, extra = {}) => ({ path, dirty: false, unpushed: 0, readable: true, ...extra });
    ok(witness([], '').hold === false, 'no holders clears');
    ok(witness([H('/a')], '/a').hold === false, 'a clean self clears');
    ok(witness([H('/a', { unpushed: 2 })], '/a').hold === true, 'an unpushed self holds');
    ok(witness([H('/a', { dirty: true })], '/a').hold === true, 'a dirty self holds');
    // The #7928 collision shape: git normally refuses a second checkout of one
    // branch, but --force / stale registrations exist — and the decision must
    // not depend on git's cooperation to protect the other session.
    ok(witness([H('/a', { dirty: true })], '/b').hold === true, 'another worktree with dirty work holds (#7928)');
    ok(witness([H('/a', { unpushed: 1 })], '/b').hold === true, 'another worktree with unpushed commits holds (#7928)');
    ok(witness([H('/a')], '/b').hold === false, 'another CLEAN worktree does not hold');
    ok(witness([H('/a', { readable: false })], '/b').hold === true, 'an unreadable witness fails closed');
    ok(witness(null, '/a').hold === true, 'malformed input fails closed');
}

say('X — #11226: a dispatch run\'s SUCCESS never merges (silence path): the gate evaluates the PR\'s own suite');
{
    // The #11202 shape via the #3269 silence path: `gh pr checks` stays empty
    // (the dropped-event look) while a workflow_dispatch run at the head sha
    // passed `static`. The old fallback read that as the verdict and fired a
    // merge GitHub refused ("the base branch policy prohibits the merge").
    // The consult now maps check-runs to run events: a dispatch-run static is
    // advisory — the wait times out refused, naming #11226 and the recovery,
    // and the doomed merge attempt is never burned.
    const s = buildSandbox('dispatchonly', { withSquat: false, poll: 1, waitTimeout: 3, checks: ['empty'], api: 'dispatch_success' });
    const head = git(['rev-parse', 'origin/forge/testfix'], s.plumb, s.env).stdout.trim();
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `wrapper refuses on a dispatch-only verdict (got ${r.status})`);
    ok(log.includes(`runsapi:${head}:dispatch_success`), 'the consult asked the run-event source at the CURRENT head sha');
    ok((r.stderr + r.stdout).includes('#11226'), 'the refusal names #11226: the PR-suite law');
    ok((r.stderr + r.stdout).includes('gh run rerun'), 'the recovery command is named at the refusal');
    ok(!log.includes('merge'), 'gh pr merge never fired — the doomed attempt is not burned');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    ok(git(['rev-parse', 'origin/main'], s.plumb, s.env).stdout.trim() === s.base, 'origin/main untouched');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('Y — #11226: CANCELLED rollup + dispatch-only success refuses at once, naming the recovery (#11202 via the #7642 path)');
{
    // The other #11202 leg: the PR's own run was cancelled by the same-ref
    // dispatch, the rollup answers CANCELLED, and the check-runs API's newest
    // static is the dispatch run's success. #11226's evidence: that verdict
    // never flips the gate — refusing here IS the fix (the old code merged and
    // GitHub refused with a message that named no check).
    const s = buildSandbox('canceldispatch', { withSquat: false, poll: 1, checks: ['cancelled'], api: 'dispatch_success' });
    const head = git(['rev-parse', 'origin/forge/testfix'], s.plumb, s.env).stdout.trim();
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status !== 0, `wrapper exits non-zero (got ${r.status})`);
    ok(log.includes(`runsapi:${head}:dispatch_success`), 'the consult mapped the sha\'s run events');
    ok((r.stderr + r.stdout).includes('#11226'), 'the refusal names #11226');
    ok((r.stderr + r.stdout).includes('gh run rerun'), 'the recovery command is named at the refusal');
    ok(!log.includes('merge'), 'gh pr merge never fired');
    ok(remoteHeads(s).includes('forge/testfix'), 'remote branch untouched');
    fs.rmSync(s.root, { recursive: true, force: true });
}

say('Z — #11226 direction 2: a base-branch-policy merge refusal reruns the PR\'s own run and retries once');
{
    // The residual wedge: the wait read a PR-suite SUCCESS, the gate still
    // refuses ("not mergeable: the base branch policy prohibits the merge" —
    // #11202's exact wording, stubbed by FAKE_MERGE=policy_once for one call).
    // The recovery: rerun the PR's latest COMPLETED pull_request run at the
    // head sha, re-wait (the rollup still answers SUCCESS), retry the merge —
    // the second call lands. A second refusal falls through to post instead
    // (bounded: one retry per session).
    const s = buildSandbox('policyrefuse', { withSquat: false, poll: 1, checks: ['success'], api: 'success', merge: 'policy_once' });
    const head = git(['rev-parse', 'origin/forge/testfix'], s.plumb, s.env).stdout.trim();
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const log = fs.readFileSync(s.env.FAKE_LOG, 'utf8').trim().split('\n');
    ok(r.status === 0, `wrapper merges on the retry (got ${r.status})`);
    ok(log.filter(l => l === 'merge').length === 2, `the merge was attempted twice (refusal, then retry) — got ${log.filter(l => l === 'merge').length}`);
    ok(log.includes('rerun:9001'), "the PR's own run 9001 was rerun between the attempts");
    ok(log.indexOf('rerun:9001') > log.indexOf('merge') && log.lastIndexOf('merge') > log.indexOf('rerun:9001'),
        'ordering: refuse → rerun → re-wait → merge');
    ok(log.includes(`runsapi:${head}:success`), 'the rerun target came from the run-event source at the head sha');
    ok((r.stdout + r.stderr).includes('#11226'), 'the recovery names #11226');
    ok(r.stdout.includes('MERGED (server truth)'), 'post completes once the merge lands');
    fs.rmSync(s.root, { recursive: true, force: true });
}

// AA — dirty PR (#7267, rediscovered as #11319): the branch conflicts with
// main, GitHub can never build refs/pull/N/merge, and NO pull_request run
// ever attaches — the rollup stays silent exactly like a dropped event.
// The six "dropped" triggers lane mini fought on PR #11277 were this one
// dirty PR; the rebase resolved it in seconds. The per-poll mergeable read
// must refuse AT THE FIRST POLL with the rebase recovery: no merge traffic,
// no timeout burn (the 90-minute liveness clock is the real cost).
say('AA — dirty PR (#7267/#11319): mergeable=false + silent rollup refuses at once with the rebase recovery — never merges, never waits out the timeout');
{
    const s = buildSandbox('dirtypr', { withSquat: false, poll: 1, waitTimeout: 45, mergeable: 'false', checks: ['empty'], merge: 'none' });
    const t0 = Date.now();
    const r = run('/bin/zsh', [path.join(s.lane, 'scripts', 'forge-merge.sh')], s.lane, s.env);
    const secs = (Date.now() - t0) / 1000;
    const log = fs.existsSync(s.env.FAKE_LOG) ? fs.readFileSync(s.env.FAKE_LOG, 'utf8') : '';
    ok(r.status !== 0, `forge-merge refuses the dirty PR (got ${r.status})`);
    ok((r.stdout + r.stderr).includes('#7267'), 'the refusal names #7267');
    ok((r.stdout + r.stderr).includes('Rebase onto origin/main'), 'the refusal names the recovery: rebase, not trigger roulette (#11319)');
    ok(!log.split('\n').includes('merge'), `gh pr merge never fires (log: ${log.trim() || 'empty'})`);
    ok(secs < 20, `refused at the first poll, not after the 45s timeout (took ${secs.toFixed(1)}s)`);
    fs.rmSync(s.root, { recursive: true, force: true });
}

say(`mergecheck: ${pass} ok, ${fail} fail`);
process.exit(fail ? 1 : 0);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) main();
