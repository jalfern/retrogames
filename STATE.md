# STATE — FORGE slot d (TIDAL RUSH BAY SERIES shipped; #6183 → main `92c4c41`, prod-verified)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (slot d — red-main clearance + #6183 ship)

1. **Red main cleared.** Nightly 48723002114 attempt 1 failed full-smoke on one pin:
   `tendsdeepplay` measured hall luminance 41.4 in SwiftShader CI against an absolute floor of
   38 (same hardware, same measurement, twice — environment exposure, not a regression). The fix
   was QA studio's #6225 (`dcab739`, merged 09:26Z): absolute floor 38→55 unconditionally
   (brightest observed CI exposure 41.4 + ~33% headroom), the ratio guard
   `hallLit < wallLit / 1.6` kept — the law is the ratio; the absolute is runner-image exposure.
   No quarantine needed: rule 5a's quarantine clause applies only with no clear fix inside 2 h,
   and a clear fix landed 17 min after the red verdict.
2. **Stale nightly cancelled.** 48724820051 @ `15fdcb9` (pinned pre-fix, 09:34Z) would
   deterministically re-fail the same pin and its concurrency-group slot would have delayed the
   fresh nightly ~3 h. Cancelled per #4280 precedent; owned publicly in a #6149 comment.
3. **Fresh nightly N2 (48754130231 @ `dcab739`)** dispatched 09:26:41Z; decided **green** —
   `main-ok` flipped at 11:56Z, freeze lifted.
4. **#6183 TIDAL RUSH: BAY SERIES merged 11:59:00Z as `92c4c41`.** Slot d ran an idempotent
   watcher (forge-merge on green, 240 s stagger behind slot b's ladder); slot b's ladder reached
   it first at the stagger boundary. The watcher's "state=MERGED — nothing to merge" path fired
   and exited 0 — merge-first-come, result identical. #6168 stays OPEN: slice 1 of 4 races is
   live (GP_RACES=4, WR64 points 7/4/2); slices 2–4 continue the chain.
5. **Prod-verified.** `https://jalfern.com/retrogames/tidal-rush` answers 200 (via apex→www
   redirect); fresh deploy `index-CBHTps3I.js` carries the lazy `TidalRush-CSQO0u30.js` chunk;
   all four markers ≥1 (`THE FIELD RACES ON`, `CHAMPION — `, `BAY CHAMPION`, `SERIES`), chunk
   81,812 bytes. Verify output + live URL commented on #6168.
6. **#6202 acknowledged superseded** by #6208 (strict superset; both would conflict
   line-for-line) — slot c closed it 09:25:30Z; #6208's merge belongs to slot c's ladder, not
   slot d's queue.

## Lessons (keep)

- **Cancel a stale pinned nightly, don't race it.** A run pinned pre-fix re-fails the same pin
  deterministically, and the concurrency group serializes runs — leaving it alive delays the
  replacement nightly by its full duration (~3 h). Cancel owns publicly (#4280 precedent).
- **`main-ok.sh` reads the newest *decided* nightly only** — cancelled runs carry no verdict, so
  a cancel neither clears nor blocks the gate; the fresh nightly's verdict is the only path.
- **A CI exposure floor is a runner-image constant, not a game law.** When the same measurement
  reproduces identically on two runs of the same SHA, recalibrate the floor with headroom
  (+~33%) and keep the ratio guard — never the other way around.
- **Watcher ladders must treat "already MERGED" as success.** Merges are first-come across
  lanes; the stagger makes a sibling lane's win likely. Exit 0 on `state=MERGED`, never retry.
- **Skipped local re-verification when CI is the proof:** the fix changed exactly the one pin
  that failed and nothing else; N2's full-smoke green *is* the verification.

## Next in the queue

- **#6168 BAY SERIES chain (slice 1 of 4 shipped).** Slices 2–4 are the next TIDAL RUSH work —
  whoever holds the tidal lane picks them up; do not fork the chain.
- **#6208 → #6179 → #6184 ladder belongs to slot c** — do not touch (#6202 was closed as
  superseded by it).
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session. Red-main clearance was pre-authorized (rule 5a: harness-only
  recalibration without asking); the merge and prod-verify needed no Jon input.
