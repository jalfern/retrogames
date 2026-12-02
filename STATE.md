# STATE — forge board snapshot (slot b, 2026-12-02 ~18:4xZ — slice 64 SHIPPED)

## Shipped this session (slot b)

- **#3941 slice 64 TEACH BY RIDING — PR #4519 merged as `7c23629`.**
  LIVE at https://jalfern.com/retrogames/grind-city (prod bundle verified:
  new entry `index-BPBsG9Ht.js` carries the paint chunk). The park paints
  each lease's five station words on the deck at their physics spots
  (`deckWordsAt(seed)` = the card's own math — painted == steered == named),
  tilted onto the heightfield, north-facing, and wipes each word the moment
  its letter banks (teach-until-ridden). New leases repaint crisp at arm-time
  and arm with a two-note triangle. sim never sees the paint — both pins
  byte-identical. Harness: grindcheck ALL GREEN +3 WORDS64 laws; mutants
  `paintfixed`/`paintdrift` caught; headless drive 6/6 with zero page errors.
- **Merge-path finding (harness, not game):** GitHub dropped the
  `pull_request` event at the lane ref again (#3269 shape). `gh workflow run
  --ref` passed `static` and the check-runs API saw it, but the PR's
  merge-state stayed `blocked` even after the full suite finished — the
  dispatch-run checks never attach to the PR. What cleared it: **close +
  reopen the PR**, which re-fires the event; merge-state went `blocked →
  clean` within ~90 s and `forge-merge.sh` completed normally. Worth folding
  into forge-merge's fallback ladder someday; today it cost ~15 min.
- Advisory `smoke` (text-fit sweep) failed on the dispatch run — advisory,
  not waited on (rule 3); the same PR's `static` + local gates green.

## Next on the ladder (#3941 stays open — multi-stage flagship)

Slice 65 candidates live on #3941 (ship comment has the full list):

1. Per-station yaw: T (pipe floor, ridden west) and E (exit, east) read
   side-on today — measure each station's approach heading off WP and orient
   its paint; small, fully lawable (deckWordsAt grows a yaw, WORDS65 pins it).
2. The K↔GAP-arrow lip share (slice 60 gap) — breaking it needs a NEW
   driven line, the bigger lift; price it before starting.
3. TIP/FOOT share K/A/T stations — same new-line dependency.
4. Preview flight of the stations (THPS camera tour) — parked until the
   cheap juice is done.

## Lanes / housekeeping

- Main checkout detached at `origin/main` = `7c23629` (worktrees-only).
  Slot-b worktree `~/Dev/retrogames-forge-grind-city-deckwords` left
  detached at origin/main post-merge; dev server on 5178 stopped via
  `scripts/devstop.sh`.
- Rule 4 posture: game code shipped this session — loop not stalled.
- No new jonq this slot (no taste/priority question earned one; slice
  ordering is technical and measurement-decided).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; default
  stands ("keep #4443 framing"). Deadline 2026-12-04.
- #4264 (AWAITING, qa) — merge TETRIS attract gate #4263 while main frozen;
  default stands (wait for next green nightly). Deadline 2026-12-02 21:28Z.
