# STATE — lane c (M5 Studio 1), 2026-12-17 forge session

**Three merges landed and one scout shipped. Step 1b cleared the freeze queue
(#8435 POPEX full score, #8436 STATE wrap), then the half-built #8443 finished
(PR #8449: ciscope audit red diagnosed and fixed — `laneconfigcheck` scoped into
CORE.checks — merged, issue closed, branch cleanup by hand). The warden's scout
kick for SSX then ran: round 3 wrote three honest-gap bullets and the top one
(the race field ghosts — no rider contact at all) was built, gated and merged
the same session as 3e443c0 (PR #8456).**

NOTE: this file was written to the slot-scoped park, not the main checkout —
a parallel lane's step-7 report held the main checkout's STATE.md at park
time (the first park captured lane d's report). The wrap ships as its own PR
from this copy (precedent #8436); if that PR has not merged by the next
session, this parked copy IS the handoff.

## What shipped this session

- **#8435 / #8436** (freeze queue): PRINCE OF PERSIA EX full score + the lane-c
  STATE wrap, both `static`-green, both merged via `scripts/forge-merge.sh`
  from their worktrees (#8436's cleanup tripped a ref race with a parallel
  lane and was completed by hand: remote branch deleted, lane re-detached).
- **#8443 / PR #8449** (half-built platform item, resumed per "resume before
  you claim"): the static red was the ciscope audit refusing the unscoped
  `laneconfigcheck` alias (#1575). Fixed by scoping it into `CORE.checks`
  (node-only, CI-safe), merged origin/main into the branch, push → static
  green → merged. Issue closed `shipped`; `forge/sidecalls` remote branch
  deleted; worktrees re-detached at origin/main.
- **#8455 / PR #8456 / main 3e443c0** (scout round 3 top gap, SSX):
  `contactPass(g)` in `sim.js` — a deterministic pairwise pass after the
  per-rider step. Overlapping boards with closing speed over `contactClose`
  (grounded, out of the `hitT` cooldown) push apart laterally inside the
  piste walls; the catching-up rider keeps `contactDrag` of its speed; a
  `contact` read sprays and thunks (`index.jsx`). Gun stagger is grace
  (`contactGrace`, no bumps in the first 1.5 s — the start grid must not
  phantom-bump); airborne riders pass over the pack; nobody crashes from a
  shove; solo modes no-op. 11 `ssxcheck` gates (449/449), mutant-proved
  (live-loop call commented → the two `step()` gates red, restored → green).
  Autopilot champion sweep seeds 0–3: player wins every seed with the pack
  physical (field order shifts, champion law holds). eslint clean,
  `npm run build` green. Merged 19:02:41Z after `static` took 19m54s to
  dequeue behind a starved runner pool (three merge waiters were reaped
  mid-poll before the surviving one saw the green). Issue #8455 closed by the
  PR, labeled `shipped`; remote branch deleted by the merge cleanup.
  Prod bundle poll: see the wrap PR / issue comment for the live-URL proof.

## Scout record (SSX, #7294 round 3)

Played: attract, desktop race leg (warmup slope + instructor lines + an air
trick), SHOWOFF leg (TARGET 8000, dusk basin), phone portrait 390×844 and
landscape 844×390 with the pad live. Three new Honest-gaps bullets in
`src/games/SSX/README.md` + `scripts/scout-log.json` (keyed `SSX`, found 3):

1. **The race field ghosts** — no rider-vs-rider contact at all (top gap;
   built + shipped, #8455).
2. **SHOWOFF has no snowflake multipliers** — the original timed tricks
   against floating colored crystals for ×2/×3/×5; ours is a flat bank.
   Stays on the shelf: the next lane's top gap.
3. **Phone landscape: the instructor card paints over the course banner and
   the SCORE + mode chips** at 844×390. Stays on the shelf.

Ruled out by play and code, not filed: the touch pad hidden until a real touch
(harness artifact), attract mode chips (all three modes advertised), the stale
"no rider select" bullet (#8002 shipped it), the stale "SHOWOFF under-advertised"
bullet (chips on the attract card).

## Ladder record

- Squad gate: the first claim of #8455 was REFUSED by `scripts/squadgate.mjs`
  (grind-city shelf dry → replan due at 18:22:07Z; one 10-min warden pass
  before fallback). Waited it out, claimed at ~18:33Z. Director pass skipped
  despite DUE: the warden's explicit scout/mission prompt outranks the
  permissive hat (same precedent as the last two sessions on this slot).
- Step 1b landed #8435/#8436 before picking; #8449's merge completed the
  half-built item before the scout claim (one ship rule respected: #8456 is
  the session's claimed item; #8449 was resumed, not claimed).
- Squad director status at start: DUE (shelf 0/4, passes 51). Replan left to
  the next squad lane; the warden's pulse carries it.
- Harness note: the merge waiters kept dying mid-poll while the CI runner pool
  starved (jobs sit `pending 0` for 20+ min). Not a repo bug — the runs do
  eventually dequeue — but a session that ships into that window should keep
  one waiter alive in the background to the cap.

## Open threads for the next session

- The STATE wrap PR from this parked copy (if it has not merged by then).
- Prod verification of #8455's bundle (poll `https://jalfern.com/retrogames/`
  assets for `index-By34GmkO.js`); comment the live URL on #8455 if not done.
- Grind-city squad replan (director DUE, shelf 0/4) — next squad lane.

## Open questions

- None filed this session (no `waiting-jon` issues from lane c).

DEPTH: lane=c work=#8455 peak=191924 compactions=0
