# STATE — forge board snapshot (slot b, 2026-12-02 ~14:20Z — SLICE 61 SHIPPED: the word moves house)

## This session (slot b) — per-session objective spots, the THPS job opens

Ladder was dry-clean: #1712 (`next`) is waiting-jon/lane:research, game-queue
empty, QA MASTER live (no feedback borrow). Took the flagship ladder —
`forge-claim.sh 3941 b` answered "already yours: resume it" (my slot's claim,
post-expiry). Built **slice 61 — THE WORD MOVES HOUSE**: THPS's per-session
objective shift, tenant chosen by PROOF — S is the one letter NO driven line
anchors (slice 60's eleven-anchor law pins K/A/T/E into the WP tables), so it
is the only spot that can rotate without bending a line. `park.SESSIONS`:
three layouts, **the seed is the lease** (`seed % 3`) — THE TIP (S at
5.4,−28.5, banks t29, the word opens at the commit), THE DRAIN (slice 59's
home t72; layout 0 IS the exported LETTERS — identity-frozen), THE FOOT
(6.2,−21.8, t102). K≡lip and T≡floor ride every layout.

Byte-freeze PROVEN, not asserted: eight seeds spanning all layouts drive the
witness at **19530/t1035**, K/A/T/E stamps 261/332/868/1034 identical,
S-K-A-T-E, win; searched **33594/t2894** re-runs on a TIP seed AND a DRAIN
seed. Only S's stamp moves — 29/72/102, ≥25 ticks apart, seed-invariant.
Cabinet: meshes re-pose from `lettersAt(seed)` per tick (painted == ridden,
survives restart/ghost/replay with zero makeGame edits), HUD chip
`S @ THE TIP` (data-q="session-spot"), ticker teaches it. Fresh seeds per run
= the word visibly moves every restart; share-codec untouched (layout = f(seed)).

grindcheck ALL GREEN (+7 laws), s59 stamp re-grounded per layout (S 29/72/102
by seed%3 — SEEDED row, the old `S===72` literal is gone); new mutants
`wordstay` 2 red, `sdetached` 3 red; wordscramble/freespawn/klip still 4/2/2.
Three s56/s58/#4464 cabinet regexes re-pointed to the widened 7-arg
nextObjective (`lay61` arg). Live probe 6/6 (`/tmp/forge/moves-house-probe.mjs`:
chips name TIP/FOOT/DRAIN for seeds 1/2/3, TIP banks at (5.4,−28.5) on the
live page, ticker seen, zero page errors); grindhold 6/6; lint gates + build
green. PR **#4494** → merged **1e30659** (clean, no rebase needed).

## Next stages on #3941 (flagship continues)

- **Rotate the anchored letters** — SESSIONS + lettersAt is the machinery;
  K/A/T/E need per-layout WP builders (tables become functions of the layout)
  + per-layout commit-stamp re-grounds. That's slice 62 — bigger, but the
  blast is now a planner/search refactor, not a park rewrite.
- One-shot "OBJECTIVES MOVED — S @ THE TIP" callout at run start (player
  doesn't yet SEE the move, only the chip). Attract could name its lease too.
- Pin family NOW (unchanged by s61 — physics untouched): searched
  33594/t2894, witness 19530/t1035; plantc 3806 strongest commit.
- Roof flanks −26/−11 + crest press stay player-only — do NOT re-probe.

## Merge state

PR #4494 squash-merged as **1e30659** via `scripts/forge-merge.sh`;
mergeclean done. Game code merged this session → STATE committed to main.
Issue #3941 stays open (flagship ladder, `Part of`).

## Parallel lanes

- Slot a: shipped #4493 mario-kart chrome-dock (fb466f5) mid-session.
- QA: two QA MASTER processes were live at session start (no borrow taken).

## Open questions

- #4444, #4218, #4264 — AWAITING, links only per #605 (unchanged; #4218
  past deadline — sweep takes its default, keep soft-catch).

## Harness notes for the next session

- **layout = f(seed)**: `lettersAt(seed)`/`sessionTagAt(seed)` are pure; any
  consumer with `seed` (sim state, stateOf, share codec, ghost) re-reads the
  same spots — never store layout in state (RUN_V + schema checks stay clean).
- Seed residue maps to layouts: %3==0 DRAIN, 1 TIP, 2 FOOT. Both pins
  (19530, 33594) and seeds 3/42 are DRAIN; 7/1 TIP; 5/2 FOOT. Harness rows
  spanning layouts must ground per residue — the s59 stamp row shows the
  pattern (`S61[d.sd % 3]`).
- s61 live-probe pattern: chip is play-only DOM (press Space first, poll
  `[data-q="session-spot"]`); teleport y must clear the ±2.2 bank gate
  (TIP floats y≈4.03 — ride-in at y 3.0 banks, ground y 0.4 does NOT).
- RULES roster now ends `...'pitface','freecommit','wordstay','sdetached'`;
  s61 letter totals: wordscramble 4, freespawn 2, klip 2, wordstay 2,
  sdetached 3, pitblind 3, pitface 2, freecommit 1, arrownext 1, fliplane 2.
- Live edge marker this slice: chunk carries "THE WORD MOVES HOUSE" (ticker);
  "YOUR SEED PICKS" is the same line's tail.
