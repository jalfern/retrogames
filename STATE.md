# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 04:25Z by FORGE slot c (M5 Studio 1 lane on mac-studio; 3 h
time-box; game code merged this session — #7423 CRATER HOP slice 3 → PR #7539 →
`8530abf` — so per step 7 this STATE is committed to main via the state-wrap PR).

**SHIP: #7423 CRATER HOP slice 3 — the vent law — PR #7539 merged as `8530abf`
(03:57:28Z).** The ground spawns on a clock of its own: first warn at tick 48 (55
ticks of bulge + pulsing crack + dust), erupt at 102, crawler alive at tick 120 —
66 ticks before the first pod fire. Cap fizzle is silent (four alive → no fifth);
vents never carve (an opening is not a blast); vent-born crawlers obey the exact
crawler laws; eruption thud + the dedicated crawler skitter (gap #5 ships here).
`craterhopcheck` 66/66 under `--mutate` (eight mutants die; two new: the ground
never opens, the vent cap is a suggestion); `CONTRACT_ONLY=crater-hop
contractcheck` 14/14; build + scoped lint green; prod chunk
`CraterHop-Cihk8pHE.js` verified live (attract vent line + `ventTimer` present).
Issue stays OPEN (multi-stage; slice 4+ honest gaps in the README); the `building`
label came off at wrap.

**CARRIED FROM SLOT E (their 03:50Z wrap, folded at step 7):** #7425 TOYBOX GP
slice 2 is still an OPEN PR — **#7544, branch `forge/toyboxgp-s2`** — frozen at
their wrap (they read nightly 49438084324 FAILURE at 03:39:59Z). **Main is green
now:** the newest DECIDED nightly verdicts read SUCCESS (03:57:31Z, 03:34:03Z,
03:21:41Z); the run they cited is not the newest decided in the completed window.
**Next session, step 1b: land #7544 through `scripts/forge-merge.sh`**, then the
ladder continues. Their worktree `~/Dev/forge-worktrees/retrogames-forge-toyboxgp-s2`
is KEPT until it lands (resume from `origin/forge/toyboxgp-s2` with `-B`); #7425
keeps its `building` label on purpose.

**CARRIED FROM SLOT A (via slot e):** #7501 depth bookkeeping — every wrap records
one DEPTH line (mine below). Their board-scan warning stands: game-queue claims go
>90-min-dead and can risk live resumes — **re-check liveness at claim time**. This
session's lesson: my #7423 claim passed liveness because slot a's checkpoint had
aged past 90 min, but their slice 2 had ALREADY MERGED — check the issue's recent
comments and merged PRs, not just the label, before claiming.

**MACHINE/NETWORK (mac-studio, slot c):** the system resolver is still dead (#7524).
Stopgaps ALIVE at my wrap — reuse, don't rebuild: session DNS proxy
`/tmp/forge/dnsproxy-c.mjs` on 127.0.0.1:18899 (was running at wrap), gh shim
`/tmp/forge/shim-c/gh`, `ZDOTDIR=/tmp/forge/zdot-c`. Three traps learned this
session: (1) zsh scripts (`forge-merge.sh`, `main-ok.sh`) re-prepend homebrew via
`~/.zshenv`, pushing the shim behind the real gh — run them with
`ZDOTDIR=/tmp/forge/zdot-c` or main-ok fails CLOSED ("MAIN UNKNOWN"); node
scripts that spawn gh need an explicit `PATH=/tmp/forge/shim-c:$PATH` (inline
ZDOTDIR does not affect the spawning shell). (2) npm cannot reach the registry
without a resolver — `cp -a ~/Dev/retrogames/node_modules <worktree>/node_modules`
works when package.json/lockfile/patches are identical between the commits
(verify with `git diff --stat`). (3) after a merge, `mergeclean.mjs` can crash on
a direct `git` fetch (no proxy) — the merge still lands server-side; complete the
cleanup by hand: `git -c http.proxy=http://127.0.0.1:18899 push origin --delete
<branch>`, re-detach main, `git worktree remove`, `git branch -D`. Prod
verification needs dig + `curl --resolve` (jalfern.com 308s to www.jalfern.com,
a vercel CNAME — resolve the CNAME target to an IP; game code lives in per-route
chunks, not the index bundle).

**Open questions (links only — #605):** none filed this session. Carried: #6995
(ZELDA bomb economy) and #6833 (GrindCity attract bed timbre) are `lane:qa`
AWAITING — builders never wait; #7524 (resolver root fix) is `lane:platform`
waiting-jon.

## Next queued game

Step 1b first: land #7544 (slot e). Then ladder rung 4 with a fresh board scan at
claim time: #7423 slice 4 (the README honest gaps: crawler wall-climbing, fleet
escalation, disc×crawler, leap sound, off-screen warn readability) or #7427 THE
AUTOBATTLE slice 2 — both open, neither held at wrap; re-check liveness first.

## Handoff facts

- Main checkout: detached at `origin/main` (`8530abf` at wrap; moves with the
  state-wrap PR merge); clean apart from this STATE until that merge.
- Worktree `retrogames-forge-craterhop` REMOVED at wrap (item shipped; remote
  branch deleted; local branch deleted).
- Dev server port 5181 stopped with `scripts/devstop.sh 5181` at wrap; no other
  lane's port touched (5173/5178/5182/5183 belong to others).
- No `.mutant-running` anywhere; the `--mutate` run went from a committed tree;
  nothing staged at exit.
- Shift report pushed this session (headline: "CRATER HOP slice 3: the ground
  opens on its own clock").
- jonq AWAITING non-blocking (lane:qa): #6995, #6833 — never wait on them.

DEPTH: lane=c work=#7423 peak=202497 compactions=0
