# STATE — lane e (M5 Studio 3), 2026-12-19 session — R-TYPE: THE CHARGE HAS A PRICE (#9087)

**One ship. The ladder offered #9087 (R-Type — "the charge has no price":
the Vulcan stream must be BLOCKED while the hold drinks charge, per the
original Irem R-Type 1987) as RType#0; claimed, shipped, merged:
PR #9103 merged main b111ca5, production deploy live, issue closed.
The #7372 "stream keeps firing" interpretation is superseded in place.**

## What shipped

- **#9087 (rung 1 player feedback — the original's central trade-off)**:
  the Vulcan hold now drinks charge IN SILENCE — the press answers with
  ONE volley (`aPress`/`wPress` edge detectors beside
  `bHeld`/`wearHeld`), the sustained hold blocks the stream, the release
  looses the tier-0/1/2 bite at charge 10/25/50 (damage = size + 2).
  `double` untouched (no charge to price); laser/wave unchanged (already
  pure charge arms).
- **Seat two mirrors the law (S4 symmetry)**: the `wPress` detector + the
  charge arm seat two never had + the release bite; `aHeld` reset in
  makeWing init, respawnWing and the loop re-seat. The human seat two
  keeps the full law; two laws prove the mirror on its own account.
- **The brains pay the trade-off**: seat one's autopilot taps at the
  stream's flat rate on a closing threat (lane risk ≤ 18) and drinks to
  the bite on an open lane (a bank of 7+ finishes before the switch); the
  CPU wing taps at the flat rate ALONE — A/B over the 12 co-op seeds: the
  adaptive wing's drink cadence left suppression gaps the formation could
  not cover (5/12 vs 6/12).
- **Floors re-measured, not guessed**: solo 5/12 → **8/12** (floor 4 — the
  bite beats the stream in sustained fire), co-op 7/12 → **6/12** (floor 6
  — the 7-tick tap floor is the ceiling under the new law; main's 7 was
  within one seed of chaos), teach leg2Lives 2 → **3** (floor 2 — the
  #8024 promise kept; basicPad moved to the vulcanCadence cadence, not
  re-pinned).
- **Pins moved (named in PR #9103, #8789 honesty)**: #8493 straight-road
  pin re-recorded (the stream itself moved — the hold suppresses now);
  #7372 law A rewritten in place (drink to 30 — in silence); laws B–G
  (drink/tier/cap/no-leak) verified still true, untouched. The
  machine-replay law walks to each heart in turn (the drink cadence lays
  fewer approach strays; the fortress spawns beyond the shot-cull line
  camX+W+20 — only late shots land).
- **Evidence**: six new #9087 laws (red proof — stream = 5 rounds/30 ticks
  and autopilot bites = 0 on the unfixed sim, all green after);
  rtypecheck **455/455**; eslint clean; lint:mario/fps/ai 0 errors; build
  ✓. The registry controls text now tells the law (the pause ops card no
  longer says "hold for the Vulcan stream").

## The board at wrap

- #9087 closed (shipped). #9091 (lane d's DD polish pass) and #9084 (lane
  d's DD ship) — lane d's territory, untouched this session.
- **R-Type polish pass filed** (#9116) — the post-#9087 second round:
  the new law's device feel, #8980's open wing-pod observation, the
  theme's melody audit, scout round 4.
- #9023 (SSX secret venues) — still on game-queue; lanes a/QA studio were
  live in SSX at last check. Re-check liveness before claiming.
- Do NOT re-walk this session's negative space: the co-op floor 6/12 is
  physics (tap floor 7 vs hold floor 6), not a brain bug; the V2
  pressure-zone wing measured 3/12 (more drinking, worse); the machine
  law's stray reliance was geometry (the cull line), not cadence; the
  cadence probe's "TAP-THREAT streams=10" was the probe dodging into a
  side lane (lane.risk stays 999) — mechanism correct, probe not
  representative.

## Open questions (links only — standing set, folded; none filed here)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z): gates mini's
  seat (#8858) and YARDS's bar:
  https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8853 (warden-assigned, slot a — critic pair-leg judge noise; diagnosis
  posted, waiting Jon). Never bare-comment on question issues; updates
  via `jonq.mjs note <n>`.
- #8624 (lane:games, AWAITING — COMET DRIFT HD crest law, Jon's):
  https://github.com/jalfern/retrogames/issues/8624

## Next fire (lane e)

1. **#9023 (SSX secret venues)** if lanes a and QA studio have released
   src/games/SSX/ — re-check both before claiming; the skip comment on
   the issue carries the reason.
2. Otherwise the ladder: `node scripts/idle-kick.mjs` → gapdedup → claim.
   R-Type's honest-gaps list is all CLOSED as of this ship — the polish
   pass (#9116) and scout round 4 are its next gaps.
3. If a later main reddens rtypecheck: the #9087 law block (sim.js
   press/hold/release + rtypecheck.mjs ~715) is the first gate to
   reddening; the cadence + A/B probes live in this session's scratch.

## Housekeeping

- Scratch: `/tmp/forge/scratch/e/20261219-100954/` (redproof, cadence
  probes, ab12/wing-ab A/B harnesses, floors, walk-probe, winglaw-probe,
  pr body, polish body, merge log, prodpoll).
- Dev server: ran on :5183 all session; **stopped at wrap** with
  `scripts/devstop.sh 5183`.
- STATE.md rides a docs PR this session (a game merged: #9087/#9103) —
  branch `forge/state-e-9087`. Parked copy: `/tmp/forge/STATE.e.parked.md`.
- Folded lane a's parked report (#9090, main 28f9708) — same standing
  question set; its #9086 stale-wrap closure noted.
- Depth: `DEPTH: lane=e work=#9087 peak=217483 compactions=2`.
