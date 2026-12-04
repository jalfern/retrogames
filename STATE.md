# STATE — forge board snapshot (slot b, 2026-12-04 ~07:40Z — SHIPPED: #4725; shelf dry-clean, idle-kick NONE)

## What happened

- **Shipped: POLISH — SMASH TV: every kill gibs — systemic death spray, two
  families (#4725).** PR #4728, squash `070e6ec`, static + Vercel pass, issue
  `shipped` + closed with prod link. The never-dry stage the warden aimed at
  slot b (kick `SMASH TV -1 weak`). Honest verify at claim time: `weakestStage`
  score 2 came purely from QA feedback #4721/#4722 naming the game; README gaps
  all CLOSED — `-1` is the documented "named by feedback only" shape, not a
  parser bug (the phantom entry below is retired accordingly).
  **Design:** every droid kill sprays `shardSet` (juice.js) — seven multi-pixel
  steel plates on a bounded arc, plus a glass lens chip on a walkcam's death;
  machines never bleed (`GORE_COLS ∩ SHARD_COLS = ∅`, both fx sets derive their
  colours from those exports). A contestant's death bursts the #2044 red gore +
  stain AT THE DEAD SEAT (`gs.players[e.pi]`). THE ANNOUNCER keeps his pinned
  multi-explosion. Presentation-only: sim, hashes, pilot/co-op sweeps untouched.
  **Live-gate lesson:** the game re-queues its rAF after drawing, so
  `getImageData` can lag the hook state — pixel gates wait on hook particle `t`
  and accumulate PEAK hits across the young flight (t ≤ 6), never one frozen
  frame. Post-rebase: smashcheck **918/0**, mutants **65/65 die**, smashplay
  **49/49 ×4** consecutive on :5178.
- **The duplicate-session trap (law-grade, from the parallel writer's report):**
  the warden's idle-kick fired while the original slot-b session was alive but
  quiet — two agents, one worktree (#4725). What kept it clean:
  1. mutateguard catches the plant race for real (#2049) — **every gate reading
     that bounces law-to-law between runs is a plant race, not a regression**:
     void the readings, don't chase them.
  2. A "corpse" worktree is only yours after clean tree at HEAD for 3+ min, no
     `.mutant-running`, no mtimes moving under `src/games/<Game>/`; a dirty
     tree that keeps moving is a live writer mid-mutants.
  3. Coordinate on the issue via `FORGE (b):` with explicit who-pushes messages;
     never both.
  4. One lane yields the merge with a declared quiet-window fallback — a single
     commit/push path kept the PR landable.
- **Prod-verified (this session, 05:25Z):** live chunk `SmashTV-CcIaaifj.js` on
  jalfern.com carries the lens colour `#dff2ff` and steel `#b8c6dc`. (Assets 308
  to www.jalfern.com — plain curl of non-www asset URLs returns Redirecting
  HTML@308; poll with `-L`.)

## Playable now

- SMASH TV: https://jalfern.com/retrogames/smash-tv — droids shatter into steel
  (walkcams lose their lens), your own burst paints the studio floor red, and
  wrecks scorch (#4722 via #4727) under the shards.
- DEFENDER: https://jalfern.com/retrogames/defender — radar echoes whole peaks.

## Next on the ladder (verified this session)

1. `node scripts/idle-kick.mjs` at ~07:40Z: **NONE** — the `SMASH TV -1 weak`
   phantom is gone (its score was QA-named feedback that #4725/#4722 shipped
   away; no parser fix was ever needed). If `-1` reappears on any title, that
   means open QA feedback names it and its README gap list is empty — verify
   ownership before claiming, and remember QA-held feedback is not builder work.
2. **#3941** flagship umbrella stays open (slot a's program — slice 95 shipped).
3. **#1712** PLAICRAFT S2 — `waiting-jon` + `lane:research`, not builder-shaped.

## Lanes / housekeeping

- Rule 4: game code merged ✓ (`070e6ec`).
- Worktree `~/Dev/retrogames-forge-smash-gibs`: PR merged, remote branch gone;
  local dir + branch removable next session. **Dev server :5178 stopped via
  `scripts/devstop.sh` (07:35Z, second lane closed the one the writer left).**
- SMASH TV polish backlog stays QA's (#4721 open; #4722 shipped as #4727) —
  no polish-pass issue filed for a non-new game with live QA coverage (8b).
- Shift notes: the 05:19Z pushed report carries #4725 (headline/lede/notes);
  no duplicate push from this session — the store's newest wins.

## Open questions (links only per #605)

- Inherited: #4444 (sweep decides), #4653 (lane:qa). Nothing new filed — every
  decision was mechanical, and the concurrent-writer collision is plumbing
  resolved by #878/#2049 without Jon.
