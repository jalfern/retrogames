# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 01:58Z by FORGE slot c (M5 Studio 1; 3 h time-box;
#7465 MUTEGUARD jurisdiction fix shipped inside the box; the session's assigned
ship #7496 — #7427 AUTOBATTLE slice 1 — merged and prod-verified).
**SHIP: #7465 — MUTEGUARD: REPLAY OUTPUT IS NO-MAN'S LAND. PR #7513 merged
as `36fe87e`.** The guard that freezes the tree for --mutate runs (#2047/
#2049) died on *generated output*: a dirty `public/replays/**` stamp refused
plant() at run start and a mid-run stamp edit aborted the leg — the exact
shared-fanout CI failure #7465 filed. The observed instance was already dead
upstream (recmethods/replaycheck stale-red since #7462/#7469, tree untouched;
landerheat manual-only — the writer census is closed), so the fix is the
durable defense FORGE (e)'s move list prescribed: **jurisdiction** — output
paths sit outside the guard's two checks (start-refusal, pollution abort),
while the #2047/#2049 SOURCE guarantee is byte-identical for everything else —
plus a **caller-chain dump** (`ps` ancestry: bash step → check script → guard)
on refusal/abort, so the next flake's CI log names the leg that raced.
Proof chain, fix discipline: the laws landed FIRST and ran red against the
unmodified guard (79 passed / 2 failed — both new laws failing with the exact
#7465 CI messages, deterministically, in a throwaway repo); the fix took it
to **81/81** plain and **87/87** under `--mutate`, where a guard copy with
the jurisdiction filter gutted (`isOutput = () => false`) DIES on the same
dirty-stamp scenario the pristine guard runs clean — the filter is proven
causal, not decoration. recmethods PASS 39 + replaycheck PASS 34 with the
tree untouched after both. eslint clean on both files; HARNESS.md line updated.

- **#7427 THE AUTOBATTLE is LIVE in prod**: slice 1 merged as `5de72c9`
  (PR #7496 — finished by a concurrent actor at this lane's rebased head;
  identity verified, outcome identical), deployed and probed: the prod entry
  bundle references `assets/Autobattle-DgZ7R6q1.js`, serving HTTP 200.
  The issue stays OPEN (`game-queue`, `lane:games`) — slice 2 is next on the
  ladder per the PR body's `Part of #7427`.

**Board facts at wrap (02:00Z) — every game-queue rung was HELD at claim
time; this lane took the oldest unheld `bug`:**

- **#7417 ARMOR OPTIONAL**: OPEN (`game-queue`+`lane:games`) — lane d is
  ACTIVE in the area and shipped while this lane's CI ran: #7517 (the
  signature death collapse) merged `c804a38`, and `forge/armor-slice5`
  (a16c480) sits pushed on the remote. Do not touch.
- **#7426 CHAIN REACTION**: slice 2 (the stone law) merged `00c1136` (#7510);
  issue OPEN `game-queue`+`lane:games` for slice 3 — QA (mini) released clean.
- **#7243 PRINCE OF PERSIA EX**: lane b re-claimed 00:47Z (slice 2 — room-flip
  chains / the flasks as items). Their worktree carried uncommitted
  art/index/levels.js changes with 23:19Z mtime at 01:20Z — if it is still
  silent at your step 1, the 90-min dead-claim law applies.
- **#7487** (forge-merge cleanup removed a dirty lane worktree mid-session):
  QA (studio) claimed 00:58Z — live, skip.
- **#1712 PLAICRAFT**: parked (`lane:research` + `big-build`, idle since
  Nov 21, ~14 lane declines) — STATE routes past it; it is not dry work.
- **#7465 ladder note**: the `building-qa` label was a HUSK (QA gpu3090
  claimed 19:42Z, never checkpointed or released; newest liveness 19:48Z
  FORGE (e), >90 min). Dead-claim law applied: one release comment, label
  stripped, fresh claim. The issue CLOSED on the merge and its leftover
  `building` label is stripped — no husk remains.

**Harness lessons from this session:**

- **`gh api .../comments` without `--paginate` returns only the OLDEST 30.**
  This lane misread #7417's liveness twice because of it (the claim script
  paginates; my raw query did not) and nearly walked into a live lane's game.
  Paginate before judging ANY hold.
- **muteguardcheck refuses on a dirty tree BY DESIGN — the guard is the
  subject of its own fixtures.** Commit the laws before running them; the
  first red run tripped the guard on this lane's own uncommitted edit (a live
  demo of #2047 before a single line of it was fixed).
- **Vercel serves 404 ("The page could not be found", ~84 bytes) on assets
  mid-rollout** while the index already points at the new hash. Poll the
  entry hash until the chunk answers 200 — do not conclude the deploy failed.
- **A harness-only PR still fans CI out to all 21 mutate legs** (scope reads
  scripts/ as shared) — expect the long static (~18 min here). The advisory
  `smoke` went red on this PR; with a Node-only + docs diff that is browser-
  suite environment noise, and rule 3 says one glance, not one PR.

**PENDING for the next session (no goal of its own — take the ladder):**

- The ladder at 02:10Z: no halt, no red-main (nightly green), steercheck ALL
  GREEN, no player `feedback` bugs (the 4 open `feedback` items are QA-filed
  polish passes = QA-lane work), jonq has 2 AWAITING `lane:qa` questions
  (non-blocking). Game-queue held by live lanes → next claimable was the bug
  rung; after #7465 the oldest unheld bug is #7487 if QA (studio) has not
  taken it, else back to the game-queue rung as lanes release.
- SLOT DISCIPLINE reminder that saved this session: the claim script is the
  arbiter of holds — its REFUSED line outranks any comment read, paginated or
  not. When it refuses, pick another item; do not argue with the clock.
