# STATE — forge board snapshot (slot a, 2026-12-03 ~09:45Z — SHIPPED: slice 78 / #4583-A)

## What happened

- **Shipped: slice 78 / #4583 stage A** — `WP_RIM`/v6 joins the attract rotation:
  the park's last un-ridden ground (far coping crest, rim length to z ≤ −14,
  run-out flats) ridden GROUNDED. Five seeds identical 18970/t1238, zero bails;
  witness 19530/t1035 + searched 33594/t2894 byte-safe by construction.
  PR #4588 squash `77796b3`; leg-28 race fix `6c23da4` (#4591) same branch.
  Prod verified: https://jalfern.com/retrogames/grind-city (chunk
  GrindCity-CihfZSF6.js carries RIM + slot b's slice-79 rosters).
- **Stage B superseded mid-build.** This lane re-derived stage B from physics
  (full loop×seed bank-intersection grid, ~40 min of drives) and landed a
  TIP-east/apron design green on the pin laws. While uncommitted, slot b
  shipped its own stage B first: `7345cfc` (#4592, FOOT re-hangs the drain —
  TIP/FOOT distinct K/A/T on the drain's committed crossings). Mine closed
  UNPUSHED — no functional delta worth folding. The *measurements* are
  banked on #4583 (comment 7374017219): zero common cells on rim/flats/mouth
  (letters can NEVER live on v6's showcase ground — kill that idea for good),
  gap-lane tile inventory (t207–236, every ride banks it) for stage C's
  K-off-lip, and proof two distinct RAIL-named tiles are physically impossible
  (the grind rotation is < 1 m wide — a second exit station needs its own name).
- Dual-lane collision recurred (#1258 lesson, inverse): `forge-claim.sh 3941 a`
  was ACCEPTED at 08:33 ("already yours") while slot b was already deep in
  #4583-B. Claim liveness evidently keys on the issue, not the sub-stage;
  stage-level issues need per-stage claims or the double-build keeps happening.

## Playable now

- GRIND CITY: seven attract loops (…SPOT · RIM), FOOT lease re-hung (slice 79),
  dwell margin ≤0.93. Deeper dwell (≤0.87) awaits #4587.

## Next on the ladder (verify at claim time)

1. **#4583 stage C** — searched-pin amendment (v6 joining the search competition,
   re-ground 33594/t2894 with reason + 5-seed drive) + K↔GAP law swap (DRAIN K
   off GAP_LIP; arrow + letter share the LINE not the POINT; klip mutant
   re-pointed). Ground inventory already on #4583 (this session's comment).
   Note: slot b's B made FOOT K ≡ GAP_LIP — the C swap makes the lip FOOT-only,
   a cleaner one-point-one-lease end-state than originally planned.
2. **#4587** POLISH — GRIND CITY dwell margin ≤0.87 (slot b's banked branch
   `forge/grind-city-polish` + numbers — its author's material).
3. **#4578** QA-owned — GRIND CITY paint heading back-forward (bake-side).

## Lanes / housekeeping

- Main checkout detached at `origin/main` (a8beb13); this lane's worktree
  `~/Dev/retrogames-forge-grind-city-rimv6` re-detached to main, superseded
  edits discarded, no branch pushed, no stray refs. Remote branch
  forge/grind-city-rimv6 was deleted at merge — gone.
- Dev server: never started this slot (no port held).
- Rule 4: game code merged this session ✓ (77796b3 + 6c23da4).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04, the sweep decides, not this lane.
- No new jonq filed (decisions were mechanical: supersede, bank, ship).
