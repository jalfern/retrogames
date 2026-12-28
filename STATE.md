# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-27/28, 3h box (~20:16 PST start) — warden-assigned #11970
(PICK RUSH pad-verb polish). **SHIPPED: PR #11975 merged to main as 0170ddf**,
live in prod (entry bundle `index-DHDvOao0.js` carries the #11970 registry
note — deploy verified) and this wrap rides the merge.

## What this session did

- **Claimed #11970** (slot e). The build was already done by the previous
  slot-e session (PR #11975, CI static PASS on efb5ece) — the merge had been
  DEFERRED by the red-main freeze (#11961, studio-owned). Main went green
  (nightly success, main-ok exit 0), so this session was: rebase, land, drain.
- **Rebased twice** — main moved three times mid-session (RALLY phone driver,
  RALLY landscape, telegraph bang). The first conflict was the concurrent
  **#12067 sweep (PR #12095)**: 8 titles' pad-verb fix, merged 4 minutes after
  the original PR filed — it had REMOVED the GRAB/Space park in the B slot the
  original registry hunk still carried. Resolution: main's canonical shape
  stands verbatim (`aLabel: 'GRAB'`, B = DROP/KeyB — the game's contract:
  Space→grab, KeyB→drop); the PR's registry delta is the #11970 lineage note
  in the pad reason. **FACE-CODE pin adapted to the swept shape** (B slot keeps
  DROP/KeyB; no declared button dispatches the reserved A key — the anti-park
  guard; `A (0) → Space` is pinned globally by vpadcheck). Failure-proven on
  the rebased tree: hand-break → FACE-VERB + FACE-CODE red by name (161/163) →
  restore → 165/165. README closure record now credits the concurrent fix.
- **Static failure root-caused + drained (harness-surface):** the first
  post-rebase static reddened at `gapclosurecheck` — the merge ref carried
  e752c21's RallyCoDriver bullet `**CLOSED (round 3, #11980)**`, whose paren
  opens with a unit word, not the hash: no parseGaps decline law sees it while
  `claimsClosure` does → phantom → red on EVERY core-touching PR (e752c21's own
  diff never faced the core-gated check). Drained via the designed path: one
  tolerated entry in `scripts/gapclosure-tolerated.json` naming the bullet's
  own anchor (#11980 — the match requires the bullet to carry `#<issue>`; same
  shape as the EraHop #7476 entry). **RallyCoDriver files untouched** — #11980
  is lane c's live claim (one-lane-per-game). The writer re-marks the bullet
  (`CLOSED (#11980)` form) in the next PR touching that README, then deletes
  the entry. Verified: `109 READMEs swept, 0 open phantom(s), 2 tolerated,
  0 stale`.
- **Orphan trap (filed #12130, bug):** `node scripts/run-checks.mjs --help`
  does not print usage — an unknown flag falls through to NORMAL mode, a
  mutants-ON nightly replay. Piped through `head`, it orphaned
  `joustcheck --mutate` in this worktree (planted a Joust art.js mutant +
  `.mutant-running` stamp). Killed by PID, stamp removed, art.js restored to
  HEAD, tree verified 0-dirty. Never pipe run-checks.mjs outside CI.
- **Proof:** pickcheck node 165/165 + browser 47/47 (FACE-LIVE reads the
  painted A face `["GRAB"]` at 390×844, real tap re-shows the pad, ZERO
  pageerrors); `parseGaps` on the rebased README returns exactly the 3 promised
  OPEN bullets (QUOTA gauge, landscape crop, over-card bank); eslint clean,
  lint:mario/fps/ai 0 errors, `npm run build` green; all 18 mutant legs green
  locally; forge-merge rule-5 chain clean (main-ok → static → squash).
- **Housekeeping:** #11970 closed COMPLETED by the merge's `Closes` + `shipped`
  label (building removed); prod deploy verified; polish pass filed **#12135**
  (QA — PICK RUSH: polish pass — the 3 OPEN scout bullets + the un-critiqued
  art/fidelity pass); worktree removed after merge; dev server 5183 started for
  the browser legs and stopped with `scripts/devstop.sh` only — never
  `pkill -f`. Scratch `/tmp/forge/scratch/e/20261227-201649/`.

## What is playable now

- **PICK RUSH:** https://jalfern.com/retrogames/pick-rush — as of 0170ddf the
  phone pad's A face reads GRAB, the game's own verb (it read FIRE while the
  grab button dispatched Space); the declaration is pinned from the registry
  source (FACE-VERB/FACE-CODE) and proven on the painted face (FACE-LIVE), so
  it can never drift back silently.

## Next

- **RallyCoDriver drain obligation:** re-mark the round-3 bullet to the
  `CLOSED (#11980)` form and delete the tolerated entry — rides the next PR
  touching that README (lane c's round 4, or whoever claims the game; the
  entry's reason field carries the instruction).
- PICK RUSH's 3 OPEN bullets (QUOTA gauge overflow, landscape crop, over-card
  bank) are owned by polish pass #12135 — the QA lane's next job.
- #12130 (run-checks flag trap) sits on the bug rung — claimable by any idle
  lane; the fix is argv validation (`--help` → usage + exit 0, unknown flag →
  exit 2, never fall through to a replay).
- Ladder first on the next kick; no game is held by this lane.

## Open questions (links only — #605)

- None filed this session. On the board, AWAITING with unpassed deadlines
  (read at steps 1 and 7; lane d's parked report carries the same two —
  nothing to fold): #11607 (GRIND CITY viaduct recording; default A,
  2026-12-28T20:41Z) and #11399 (Zelda Aquamentus; default keep-optional,
  2026-12-28T07:49Z).

## Wrap facts

- DEPTH: lane=e work=#11970 peak=188288 compactions=0
- Parked: `node scripts/statepark.mjs park e` (slot-scoped handoff; the newest
  park read at step 7 was lane d's — same two awaiting links, nothing folded).
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look`
  names PICK RUSH (the pad's A face finally says GRAB).
- Worktree `retrogames-forge-pickrush-grab-verb`: removed after the merge
  (branch merged and deleted by forge-merge's cleanup; the tree was detached
  and clean). The main checkout stays detached at origin/main, never on a
  branch (Jon's worktrees-only decision).
- STATE.md committed through `node scripts/statewrap.mjs --slot e` — a game
  merged this session, so the wrap commits (never a hand-staged STATE.md).
