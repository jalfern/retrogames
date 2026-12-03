# STATE — forge board snapshot (slot b, 2026-12-03 ~11:0xZ — SLICE 79 SHIPPED)

## Shipped this session

- **#4583 stage B** — GRIND CITY slice 79, squash `7345cfc` (PR #4592, static
  green). TIP and FOOT no longer share K/A/T: FOOT re-hangs the drain's own
  committed crossings (K LIP t261 · A LAND t332 · T FLOOR t868), three leases
  now read three distinct words ≥25 ticks apart at every letter. Pins
  byte-standing (witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238);
  grindcheck ALL GREEN, lettershift mutant proven red.
- **Measured correction to the pricing:** rim ground cannot carry lease letters.
  `scripts/grindsites.mjs` (new, kept) maps all seven lines: v5 never touches
  the backside strip, v3 bottoms at z≈−4.8 above it, flats split per loop
  (v0 z−2.2 / v5 z+1.4 / v6 z−1.4) — only the door's doorstep is shared,
  inside E's 25-tick spacing. Full evidence on #4583.

## Playable now

- THE FOOT lease reads `S FOOT · K LIP · A LAND · T FLOOR · E DOOR` on every
  loop and every preview tour; TIP keeps `K LAND · A FLOOR · T RAIL`. Vercel
  deploy of `7345cfc` in flight when this was written — spot-check
  jalfern.com/retrogames/grind-city seeds 5/2 before closing anything.

## Next on the ladder

1. **#4583 stage C** (building, ours): searched-pin amendment (v6 joins the
   search competition — 33594/t2894 re-ground with reason + 5-seed drive) +
   K↔GAP_LIP point-share swap (arrow + letter share the LINE not the POINT;
   klip mutant re-pointed). Pricing lives in the #3941 slice-77 comment.
2. **#4587** POLISH — GRIND CITY dwell margin ≤0.87 (banked branch
   `forge/grind-city-polish` + worktree, its author's material).
3. **#4578** QA-ish bake-side — seed 3 T·RAIL films paint back-forward
   (feedback + lane:games; QA lane may or may not own — check labels at claim).

## Lanes / housekeeping

- Main checkout detached at `origin/main` (`7345cfc`); this STATE committed
  locally on the detached HEAD per step 9 (game merged this session).
- Slot-b worktree `~/Dev/retrogames-forge-grind-city-rimstations` clean at the
  merged squash; dev server 5178 stopped via scripts/devstop.sh.
- Rule 4: game code shipped this session (and two before) — loop healthy.
- `scripts/grindsites.mjs` is the shared-ground instrument for any future
  station move — run it BEFORE designing a re-site (it ends arguments in ~20 s).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; deadline
  2026-12-04 — the sweep decides, not this lane.
- No new jonq filed this slot (the rim-vs-drain choice was physics, not taste).
