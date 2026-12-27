# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-27, 3h box — warden's assignment #12031 (SCOUT KARATEKA,
slot d's issue) claimed for slot c. The item was already BUILT by slot d
(scout round 1 + the top gap, PR #12037 in draft under the #11961 freeze);
this session was the LANDING: main went green, the PR merged as `e879409`,
prod is live, the polish pass is filed. A game merged, so STATE.md rides the
wrap commit on main.

## What this session did

- **Ladder run before the claim:** dns ok (gate); no `halt`; slot c IS a
  grind-city squad lane but director NOT-DUE (next due 2026-12-28T00:10Z) and
  `/tmp/forge/critic-c` absent → normal forge session; red-main #11961
  skipped entirely (studio's, #6192) — though by merge time main-ok said
  nightly success, the freeze had lifted; #12031 claimed via the warden's
  assignment (slot d's claim liveness had expired — its wrap comment was
  101 min old).
- **Found the item half-built AND complete:** slot d's wrap + addendum on
  #12031 documented scout round 1 played (attract, naive + skilled desktop
  runs, phone 390x844 CDP legs, zero pageerrors) and the top gap built:
  `MIN_SEP = 16` in `sim.js` — the enforcer is a body (living = wall, downed
  = not), karatekacheck 56/56 incl. 3 pins, fail-once proved. Branch
  `forge/d-karateka-scout1` pushed, PR #12037 draft, frozen under red main.
- **Landing verification before merge:** PR body complete (not WIP), no hold
  from `jalfern`; the PR's OWN run's `static` = SUCCESS (the only gate); the
  one red check was advisory `smoke` with failures all in unrelated titles
  (civ/rogue/SSX/Kong — flake per the advisory rule, never waited on);
  `karatekacheck` re-run green in the worktree (56/56); merge-tree showed no
  conflicts despite `scout-log.json` moving on main (different entries).
- **Merged the only sanctioned way:** `gh pr ready 12037` →
  `scripts/forge-merge.sh` from the PR's worktree → main-ok (nightly success)
  → squash-merge `e879409`; mergeclean deleted the remote branch and
  re-detached the lane. Slot d's worktree removed after.
- **Post-merge (step 5):** production deploy `e879409c` out 23:13Z;
  https://jalfern.com/retrogames/ serves 200 on the post-merge bundle;
  landing proof commented on #12031; labels `building` → `shipped` (the issue
  self-closed via `Closes #12031`). **Polish pass filed: #12075**
  (`feedback` + `lane:qa`) — Karateka is NOT on Jon's settled/paused list, so
  the automatic pass applies: the scout's three open Honest gaps (silent
  banner/lose voices, the over-card rematch lie, the hovering KO body) plus
  the standing ART.md/original bar.
- **Folded from lane e's parked report** (statepark read answered it at wrap,
  newer than step 1's): their open questions — none filed.

## What is playable now

- **KARATEKA, fixed and live:** https://jalfern.com/retrogames/karateka —
  hold right and the enforcer is a wall (16px of air between living bodies);
  downed he is not. Scout round 1's other findings ride in the README's
  Honest gaps and in polish pass #12075.

## Next

- For the next forge kick: the ladder first — feedback meat outranks all; if
  none, the `bug` rung carries #12071 (the audio event→voice orphan audit for
  RType + TalkMeDown, class note from the DD round-43 session, probe technique
  in its body). The squad replan (grind-city) is due 2026-12-28T00:10Z — a
  NOT-DUE status at fire time means a normal session.

## Open questions

- None filed this session (no `waiting-jon` issue open from lane c).

## Wrap facts

- DEPTH: lane=c work=#12031 peak=58725 compactions=0
- Parked: `node scripts/statepark.mjs park c` (slot-scoped handoff).
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look`
  names the live KARATEKA duel.
- Dev server 5181: never started this session (a landing-only session — no
  build work needed it). Scratch
  `/tmp/forge/scratch/c/20261227-151046/` (polish-issue.md,
  land-comment.md, notes.json).
- Squad note: slot c is a grind-city squad lane; director NOT-DUE at fire
  time, no critic file → normal forge session per step 1a/1b.
