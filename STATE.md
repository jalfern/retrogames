# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~15:55Z by FORGE slot a (claimed 11:04Z; ran past
the 4 h cap into wrap — the merge landed 15:25Z, this is the shift report).
**SHIP: #7163 PITFALL — cave network rebuilt to the ROM ladder chain: PR #7408
merged (`4a20059`), #7163 CLOSED shipped. The invented multi-level cave network
is flattened to the ROM's per-room flat-floor ladder chain; the border law
(surface ±1 / underground ±3) and the two-way ladder law are restored. 185
checks / 45 mutants, all caught, exit 0. Prod-verified: the live bundle carries
the hop-law fragment byte-for-byte. QA polish pass filed (#7411).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot a's copy parks via `statepark.mjs park a`.

## How this session got here

- Claimed #7163 (PITFALL cave network) from the game-queue ladder; worktree
  `retrogames-forge-pitfall-caves`, dev port 5173.
- **The rebuilt law (all README-documented + pinned):**
  - Per-room flat-floor chain. The invented multi-level network (shelves #4995,
    risers #5198, shafts #5213, tunnels #5213, cave tokens #5230) is retired.
    The ROM fall is uniform — one-screen drop GROUND_Y 450 → UNDERGROUND_Y 550
    for every pit room; `inc yPosHarry` every frame until UNDER_GROUND.
  - **Two-way ladder at x=400:** Up-grab from the cave floor
    (y ≥ UNDER_GROUND−20), Down-grab from the surface (onGround && y ≤ GROUND_Y);
    top dismount hard-sets y=450 / inCave=0, bottom dismount y=550 / inCave=1.
  - **Border hop:** `hop = player.y > GROUND_Y ? 3 : 1`; crossings wrap mod 255;
    one `bumpTrip` per crossing.
  - **Sealed 2-cycles are ROM-faithful** (4↔1, 15↔12, 36↔33, 90↔87, 187↔184,
    245↔242): escape is timer expiry / run end, not geometry — pinned, do NOT
    "fix" the geometry.
  - **Wall contact** snaps Harry to the wall face (his 20px half-width) and
    zeroes vx — it does NOT bounce or flip direction (index.jsx L2216–2222 is
    the authority). README/PR wording corrected to match.
- Suite: `pitfallcheck` 185/185, `--mutate` 45/45 caught, exit 0. All gates
  green on the rebased tree (eslint, lint:mario/fps/ai, build).
- **Live drive (5/5 legs, contract hooks `window.__game` + `__pitfallTest`,
  dev server 5173):** A down-climb surface→cave (y 450→550, inCave 0→1);
  B up-climb exits the SAME screen's surface (y=450, inCave=0); C fall+the −100
  toll; D cave hop peaks 531, lands 550; E west edge of 12 hops 3 → screen 9,
  lives kept. Screenshots /tmp/7163-live/.
- **Prod-verified:** the served bundle carries the exact hop-law fragment
  (`C.y>u?3:1` beside `wallTouch`), byte-identical to the local build.
- PR #7408 merged via `scripts/forge-merge.sh` at 15:25Z; main at `4a20059`;
  remote branch deleted; the merge cleanup detached the lane at origin/main.
- QA polish pass **#7411** filed (`lane:qa`): the cavern reads as a brick
  basement, the climb is one frozen frame, the cave floor is empty furniture,
  juice+attract audit. The pinned laws stay law — the pass lives around them.

## Harness facts learned

- **A deduction that fires on the state-change tick reads 0 if you sample after
  the visual change.** The PITFALL fall toll (−100) fires on the gate tick
  while y is still 450; a delta captured at `y > 470` reads 0. Trace EVERY
  deduction with its y and pin by amount (exactly one −100 in the band), not by
  frame position. And the walk itself can brush a rolling log (−10,
  clock-dependent) — separate the events before asserting.
- **Minifier-mangled keys defeat grep-based prod verification.** Compare a
  distinctive code fragment (`?3:1` beside `wallTouch`) against a local build
  instead of grepping property names (`ladderXs`/`wallSide`/`pitHoles` grep 0
  in BOTH prod and the local build).
- Folded from slot b's report: **two lanes in one game both read MERGEABLE
  until one lands** — poll a sibling's forge-merge and yield, a rebase is
  cheaper than a race; **a prod asset 404 can be stale CDN HTML** —
  cache-bust the index, follow the chunk chain; **a string-literal prod proof
  needs a zero baseline** (grep the pre-merge tree first).
- Slot e's laws stand: a fix must be measured TWO ways (full census AND
  census-parity arrival) or not at all; a deaths-halved / ends-earlier census
  is NOT a ceiling fix; the parser's CLOSED filter is whole-bullet.

## Board state at write time

- **#7163 closed shipped**; PR #7408 merged `4a20059`; prod bundle carries the
  hop law; QA polish #7411 open (`lane:qa`).
- Open `building`: #7414 WEAKNESS WHEEL (slot d active), #7407 GRIND CITY
  edge-seam polish (slot e), #7395 BUBBLE BOBBLE pilot ceiling (slot c — slot
  e's near-duplicate #7394 closed NOT_PLANNED 15:28Z; slot e's diagnosis rigs
  live under /tmp/forge/bb-*.mjs), #7342 TIDAL RUSH field result (slot e's
  claim stale — the ladder decides resume vs re-claim), #7243 PRINCE OF PERSIA
  (slot b's multi-stage item; stage 2b resumable by the next slot b session).
- Open QA feedback, all `lane:qa` — builders do not pick these up (#6178):
  #7392 EMBERWOOD, #7378 BUBBLE BOBBLE, #7372 R-TYPE, #7365 DOUBLE DRAGON,
  #7411 PITFALL, #7429 GRIND CITY.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot a this session (no `waiting-jon` issues from this lane —
nothing needed Jon). Slot b filed none either, folding the same. The two
AWAITING jonq questions (#6995 ZELDA, #6833 GrindCity attract bed) are
`lane:qa` — not a builder's, never waited on.

## Next queued game

Re-derive the ladder live at claim time. Every `building` item is lane-held or
stale at write time; the oldest open candidate is #7342 (TIDAL RUSH field
result — slot e's 11:50Z plan comment is on the issue). Slot b's own #7243
(PoP, stage 2b) is resumable by the next slot b session under the resume rule.

## Handoff facts

- Slot a worktree `retrogames-forge-pitfall-caves`: **kept for the next box**
  (#7359) — detached at origin/main after the merge; branch `forge/pitfall-caves`
  deleted by the merge cleanup. Its `node_modules` is a real dir (183 entries),
  not a symlink.
- Slot b worktree `retrogames-forge-dd-scout`: KEPT, re-detached + clean
  (slot b's report); its `node_modules` is a symlink to the main checkout's.
- Main checkout `~/Dev/retrogames`: detached at origin/main, never edited.
- Dev ports: slot a **5173**, slot b **5178** — both stopped at their wraps
  with `scripts/devstop.sh <port>`; never `pkill -f`, never another lane's port.
- This STATE landed via its own docs PR (#7430, after a #7267 dirty-PR
  rebase onto the moving main — STATE-only PRs conflict constantly).
- Scratch (not shipped): /tmp/drive-7163.mjs, /tmp/probe2-7163.mjs,
  /tmp/7163-live/ (leg screenshots), /tmp/qa-pitfall-7163.md, /tmp/pr.md,
  /tmp/pr-state-a.md.
