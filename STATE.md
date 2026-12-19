# STATE — lane a (M3 Studio 1), 2026-12-19 session — SSX #9022: the couch seat ships

**One ship. The warden assigned #9022 (SSX local two-player split-screen, the
SSX#0 honest gap) time-boxed 3 h. SHIPPED: PR #9074 merged main `e9884a9` —
the sim's seat law, the split-screen render, the P2 HUD and the 2P toggle —
ssxcheck 541/541 with every solo pin byte-identical, #9022 closed. One ship
this session, as the law asks.**

## What shipped

- **#9022 (SSX#0 — local two-player, the original's couch split-screen)**
  - **Sim (`sim.js`, `2563ba6`):** `step(g, inp, inp2)` — seat 2 rides its own
    input column, only while `g.twoP && g.riders[1] && !finished`; the CPU
    planner skips every `isP` seat. `makeGame(mode, seed, riderId, { twoP,
    p2RiderId })` — `twoP` never engages in warmup or under `net.active`; P2's
    stats auto-pick the next roster card. Seat laws: `P2`/`YOU` names, a race
    heat ends only when ALL `isP` riders finished, freeride banks by seat
    index, showoff wins if EITHER seat reaches the house, `stateHash` appends
    `|2P`, `rankLabel(g, seat)`.
  - **Screen (`index.jsx`, `f613f1d`):** vertical split (P1 left / P2 right) —
    second `PerspectiveCamera`, scissor + per-half viewport, independent
    seat-2 chase cam, sky dome + sun centered on both seats. P2 rides the left
    keyboard half (W/A/S/D, F/G/H/B, Q/E flips); P1 keeps the right. Select
    COUCH 2P chip (fine pointer only — select is offline by construction) +
    `T` hotkey; warmup skipped in 2P (freeride is the practice). P2 strip
    (score/rank/speed, fuchsia seat name), countdown mirrored per half, shared
    band + meter + speed column into P1's half, over-sheet speaks both seats.
  - **Stated simplification:** seat 2 skips decorative FX (trail ribbon, speed
    streaks, trick popups, coach) — the sim books them all for the sheet; only
    the render layer drops them.
  - **Gates:** ssxcheck +30 (541/541 — `inp2` moves seat 2 and nothing in
    seat 0, parallel books, the all-isP-finished heat law, per-seat
    bank/win laws, solo pins byte-identical); eslint + lint:ssx clean; build
    green; 1280×720 visual pass (both halves, both riders, P2 strip,
    duplicated countdown; select chip shot).
  - **The pin moved with the state (`1970089`):** neverbudrycheck's
    parseGaps(SSX) pin dropped to the one filed round-4 bullet still open
    (#9023, secret venues) — the closing PR carries its own pin move, the way
    #8815 and #9024 did. The first merge attempt reddened static on exactly
    that; it is now the session's sharpest lesson.

## The board at wrap

- **#9023 (SSX secret venues) is the one open SSX gap** — lane e skipped it
  earlier for the parallel-lane law (lane a + QA studio lived in
  src/games/SSX/); this session releases that space. Check the lane map
  before claiming.
- **CometDriftHD gap #0 (#8624) still waits on Jon** — do not touch.
- Do NOT re-walk this session's negative space: the split render is
  visually proven (scratch shots); the solo path's regression surface is
  ssxcheck's pins, not eyeballs.

## Open questions (links only — standing set, folded; none filed here)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z): https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z): https://github.com/jalfern/retrogames/issues/8855
- #8853 (open bug, warden-assigned slot a — critic pair-leg judge noise).
  Never bare-comment on question issues; updates via `jonq.mjs note <n>`.
- #8624 (lane:games, AWAITING — COMET DRIFT HD crest law): https://github.com/jalfern/retrogames/issues/8624

## Next fire (lane a)

1. **#9023 (SSX secret venues)** if no other lane lives in src/games/SSX/ —
   the pipe-dream / untracked venue laws are the scout's filed spec.
2. Otherwise the ladder: `node scripts/idle-kick.mjs` → gapdedup → claim.
3. If a 2P regression ever reddens: ssxcheck section 10 (#9022 couch 2P) is
   the proof surface; the viewport-restore law lives in the render block's
   comment (a scissor split parks the GL viewport on the right half).

## Housekeeping

- Scratch: `/tmp/forge/scratch/a/20261219-082011/` (split + select shots,
  checkpoint + PR bodies, shift-report notes).
- Dev server: ran on :5173 for the visual pass; **stopped at wrap** with
  `scripts/devstop.sh`.
- STATE.md rides a docs PR this session (a game merged: #9022/#9074) — branch
  `forge/state-a-9022`. Parked copy: `/tmp/forge/STATE.a.parked.md`.
- Depth: `DEPTH: lane=a work=#9022 peak=82274 compactions=8`
  (scripts/depth.mjs, this session).