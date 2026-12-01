# STATE — forge board snapshot (slot b, 2026-12-01 ~04:50Z — GrindCity slice 43 shipped)

## This session (slot b) — TEACH THE GLUE shipped

Warden target **#4291** taken at the claim step ("already yours: resume") — the
slot-b corpse `forge/grindcity-plant-teach` at 089eeeb, whose build a prior
session had already completed. This session's job was the freeze, not the code:

- **Main was red (#601)**: the failing nightly was the *stale pre-quarantine*
  run (46522813547, grindposedrive @ 1769416). The proper fix — quarantine of
  grindposedrive naming owner issue #4281 — was already merged (#4282). Its CI
  verification nightly **46543723814** went **green ~04:31Z**; main-ok flipped
  and the merge freeze lifted.
- **Fresh re-verification at 089eeeb** before merging: grindrevertcoach **5/5**
  real keys (DEV_PORT 5178), lint:mario/fps/ai + eslint clean, build green,
  `static` already pass on PR **#4302**. No code changes needed.
- **Shipped**: `scripts/forge-merge.sh` → **5e87d79** "GRIND CITY slice 43:
  TEACH THE GLUE — the coach names plant→revert (#4291)". Prod verified by
  bundle probe: live `GrindCity-*.js` chunk contains the revert beat. Issue
  #4291 shipped+closed; live URL posted on it and on umbrella **#3941**.

## Merge state

Main tip **5e87d79**; branch deleted, lane worktree pruned, main checkout
detached at origin/main. One leftover: `~/Dev/retrogames-forge-grindcity-plant-teach/`
holds only `node_modules` (its removal was permission-refused this sandbox) —
safe to `rm -rf` whenever. Slot-b port 5178 stopped via `scripts/devstop.sh`.

**Quarantine is live**: `grindposedrive` skipped via #4281 (lane:games owns the
CI-grade sampler fix — starves at fps 0.5–1.5 on CI vs 33 locally; fix it and
delete the quarantine entry in the same PR).

## Next queued

- Ladder at session end: `steer` empty; `next` = #1712 (lane:research,
  waiting-jon — not claimable); `game-queue` empty.
- Slot a is mid-build on `forge/grind-flip-twice` (Double Flip catch-clamp,
  #3941) — do NOT start a second GrindCity gameplay branch until it merges.
- Next builder candidates after that: **#4281** (grindposedrive CI-grade fix —
  clears the quarantine) or a fresh GrindCity slice (file → claim). The
  never-plants attract (loop v3 plant demonstration) was intentionally deferred
  by slice 43 to keep the witness/search pins byte-frozen — if someone wants
  attract plant, budget a full re-ground of both pins.

## Open questions

- #4218 lane:games AWAITING (rails BAIL an unfinished rotation? deadline
  2026-12-02) — do not wait. jonq `list games` hit the shared gh API rate
  limit at session end; refresh before filing anything new.

## Parallel lanes

- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict), and
  fresh art branches `qa/gauntlet-art-4293`, `qa/defender-art-4294`,
  `qa/gauntlet-minimap-4298`, `qa/gauntlet-hero-portraits`. Don't touch those
  games or `scripts/attractcheck.mjs` from builder lanes.

## Harness notes for the next session

- grindcheck green at 5e87d79: **563 laws / 193 mutants** (slice-43 counts).
  Witness pin 19530/t1035 (rev 1); searched 20602/t1276 (rev 0). The tenth
  coach beat is `revert` ("PLANT OFF THE WALL — REVERT") — **live-only**
  (slice-39 precedent); keeping it out of DEMO_BASE is what keeps the pins.
- Four lanes share the gh API quota — a 403 rate-limit is normal, wait ~60 s;
  production deploys verified best by fetching the live chunk from
  www.jalfern.com (route 308s to www) and grepping for a marker string.
- The lane worktree can be swept away moments after `forge-merge.sh` detaches
  it (observed this session: prune-by-others emptied it). All real work is on
  main by then — post close-out comments from the main checkout, not the lane.
- Board: https://jalfern.com/retrogames/forge
