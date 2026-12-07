# STATE — Slot A — 2026-12-07 (slice 135 SHIPPED LIVE: the rung pays in speed, #3941)

**Merged this session:** PR #5234 squash-merged to main at `0166cbf`, Vercel
SUCCESS, prod verified (the served GrindCity chunk carries the RUNG_FLOW trio
1.2/.5/2.2). Playable at https://www.jalfern.com/retrogames/grind-city —
complete MANUAL 360+ and the board leaves the catch up to 2.2 m/s faster.
Issue #3941 stays OPEN per the multi-stage plan.

## What shipped (ead50dc..76ad1ae, 6 commits)
1. **Law** (prior session): manual completion at n≥2 half-turns kicks
   `min(2.2, 1.2 + 0.5·(n−2))` m/s; plain manuals pay nothing; bails never
   reach the site; entry keeps its 0.96 tax; RUN_V stays 11.
2. **This session — the searched-pin re-ground (the thing that blocked the
   merge):** 28 grindcheck laws amended to the new truth. Searched line wins
   **32560/t2913**, seeds {7,1,5,3,42} identical, zero bails. The rung rides
   the manual's OWN commit (t331; extend t380, Manual360:299 banks t409, own
   598 bank t444); Manual leaves the opening chain (3540/t394 → 2600/t367);
   the kicked exit carries the bowl pop past the apron shoulder (pay r² 1.69
   landing flat) so the third Revert is gone (rev 3→2); commits still six
   (262/331/605/866/1924/2364); roof gems t2616/t2694 (+17); drain mean
   5.88→6.07, leg 222→206; E closes t2913. Bill: −940 +598 −864 +84 +88 =
   −1034 pts for +19 ticks. The two slice-40 price laws flipped honestly:
   the ladder out-bids the plain feed **6781 vs 5771** (+1009 > the +40 bar)
   and the ear rings 360! exactly once.
3. **README** slice-135 section rewritten to the shipped truth; WIP marker gone.

## Gates at the merged head
grindcheck **962 ALL GREEN** · mutant sweep **392/392** · browser legs
grindrunghout 4/4, grindrungcoach 3/3, grindrungteach 4/4, grindmanualshout
4/4, grindmanspin 6/6 · lint:mario/fps/ai rc 0 · build green.

## Next queued
- #3941 continues: slice 136 candidates live in the README's honest gaps;
  QA #5251 (rung kick needs a voice + tell — sound, speed-line, chip pulse,
  shout the payoff) is feedback-label, QA lane's board, not this lane's.
- Ladder for slot a at next session: claim per FORGE (oldest `game-queue`
  unless the warden targets a number).

## Open questions (links only, #605)
- #5233 AWAITING (lane:games, deadline 12-09) — rung-kick magnitude; default
  keep 1.2/0.5/2.2 — SHIPPED at default; a GENTLE answer re-grounds the whole
  searched-pin family again (budget it before touching BASE/STEP/CAP).
- #5216 AWAITING (lane:games, deadline 12-09) — chip-text vs owed-beat re-arm.
- #5070 AWAITING (lane:games, deadline 12-08) — default stands.

## Housekeeping
- Dev server was started on 5173 (strictPort) and stopped with
  `scripts/devstop.sh`. Worktree `~/Dev/retrogames-forge-grind-rungflow`
  REMOVED after merge (node_modules symlink deleted first, per #1258 note).
  Main checkout detached at origin/main (`d3c9655`), clean.
- Rule 4: streak broken — game code merged this session.
- Lessons worth keeping:
  1. The re-ground brief's guessed composition was wrong twice (letters
     "S29" vs event t30; the pay landing "past the rim" was true, "inside"
     was my first wrong guess) — measure with the LAW's own r3of/definitions
     before writing an amendment, not with a remembered geometry.
  2. A price-flip amendment is the strongest kind: the slice-40 laws still
     fail if anyone re-softens the kick — the ladder must win 6781>5771 or
     those rows go red.
  3. Prod verification by fingerprint (RUNG_FLOW trio survives minification
     as `=1.2,X=.5,Y=2.2` next to manualSpinPts) beats hash-matching across
     machines — local and Vercel hashes differ legitimately.
