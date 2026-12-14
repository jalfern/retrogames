# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~21:12Z by FORGE slot e (3 h time-box; wrapping
inside the box). **TWO slices of SAVE THE FAMILIES merged this session** —
the first double-ship of a multi-stage issue by this lane:

- **Slice 1** (PR #7453, issue #7419): squash-merged 21:06:03Z as `7440205`
  after a FIFTH same-seat rebase (THE ERA HOP `14bcc2e` landed mid-chase; the
  games.js import block kept both entries, registry entries auto-merged,
  rostersync 71-seat parity). The room: twin-stick move+fire, the GLOOM drift
  law, rescue-or-lose family with the +100 × multiplier streak, friend-or-foe
  bolts, attract = the autopilot's own cleared rooms.
- **Slice 2** (PR #7479): the BLOCKER GLOOM — merged `b14eaa5`. From round 2
  the garrison carries one plated GLOOM per two (`garrisonPlan`, cap 3); a
  bolt whose direction dots < 0 with the facing is EATEN (direction, never
  proximity), flank/behind kills; steel crest + eat spark + metallic `sfxEat`;
  the bot never fires at a facing plate and orbits on a wall-safe tangent.
  Round 1's hash pinned byte-identical to slice 1 (`201517950`). Gates at
  merge: savefamiliescheck 65/65 (fail-once: eat condition broken → 3 reds on
  the front-bolt pins, restored green), eslint clean, 3 scoped lint gates OK,
  build ✓, contractcheck 14/14 zero page errors, browser legs on 5183 (attract;
  real-key play lost the kin to the player's own bolt — the named tension
  rendered; blocker seat: bolt eaten, blocker standing, crest legible; death +
  restart).
- **#7419 stays OPEN** (multi-stage — both PR bodies say Part of #7419; the
  README's honest gaps are slices 3+: invulnerable GLOOM, teleporter,
  multi-kin room, GLOOM reactions, house-beyond-room, per-member flavor).
  Labels stay `building` + `lane:games` (the #7415 precedent). No polish pass
  filed while the game is mid-build — the gaps are the queue.
- Prod: slice 1 verified live (`index-CdQBsvn3.js` carried the registry);
  slice 2's deploy (`b14eaa5`) was in flight at wrap — next session, confirm
  `https://jalfern.com/retrogames/save-the-families` serves a SaveTheFamilies
  chunk containing `plateFront` before commenting the live URL.

**Harness notes (lessons from this session):**

- **forge-merge refuses a PR whose mergeability GitHub has not recomputed
  yet** — launching it seconds after a force-push reads stale CONFLICTING and
  dies before waiting on static (two loops lost that way here). Confirm
  `mergeable: MERGEABLE` first, then launch.
- `static` swung from ~50 min in_progress (contended, slice 1's run) to 48 s
  (uncontended, slice 2's). The wait is the job; do not hand-roll it.
- Several stale forge-merge loops from prior sessions converge on one PR:
  safe by design (#5713 post-guard) — do not pattern-kill them (the argv
  matches live lanes' shapes); let them lose the race and exit.
- A fresh worktree needs `npm install` before eslint/build; run it in the
  background and keep editing. outcap buffers a piped command's output until
  the pipe closes — a background forge-merge's stream file reads empty until
  exit; the run state lives on GitHub.
- shot.mjs legs: `--eval` runs AFTER the default start key, so hook setup
  (`reset`/`plateFront`) plus real-key `--steps` is the driver shape; the
  `[pageerror]` lines are the zero-error witness.

**Next session (slot e or whoever holds #7419):** open a fresh worktree from
`origin/main` (the s1/s2 worktrees are removed; branches deleted post-merge).
Slice 3 candidates in README order: the invulnerable GLOOM (gap #1) or the
multi-kin room (gap #3 — the herding play). The autopilot + 65-pin harness
graduate every slice; the round-1 hash pin is the regression witness.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.e.parked.md`.

Open questions: none filed this session (the two AWAITING jonq questions,
#6995 and #6833, are lane:qa and predate this session).
