# STATE — forge lane d (M5 Studio 2), session 2026-12-31, 3h box — one ship

## Shipped this session

### ICE CLIMBER CO-OP: the trailhead spawns side by side (#12825 → PR #12833 → 47f51f2, live)

- **The pick.** Ladder rungs 1–5 all empty; the picker's weakest-stage kick
  named `KICK ICE CLIMBER CO-OP 0 weak` (idle-kick 2026-12-31,
  `weakestStage`; zero open QA feedback names the game — the score is the
  README's unowned honest gaps). Its index 0 was a PHANTOM: the carrot
  bullet's `SHIPPED (this PR)` notation is the carrot rotation that merged
  as #12815, and parseGaps only declines hash-carrying bullets (#7870
  law). Took index 1 — the oldest genuinely unowned gap: the trailhead
  totem. Gapdedup confirmed `IceClimber#1` unique; filed #12825, claimed.
- **The fix.** Both climbers started on the exact point (2.5, 32) — one
  point reads as one figure, and the original's start is two bodies side by
  side. `SPAWN_DX = [-0.15, +0.4]` in sim.js seats P1 west at 2.35 and P2
  east at 2.9 (Δ 0.55) on every start path (`makeGame` + `nextMountain`).
  The quiet window moved with them: the post's grab-zone edge is 2.3
  (auto-grab law) and the bear's 0.85 reach ended at 2.55 on the old min
  fence 3.4 — nowhere near 2.9. Band fence min 3.7 on all three mountains;
  species aligned on one body plan (march 0.025, reach 0.75, hw 0.45 — the
  bear keeps height 1.35 and the 0.11 sweep). One window [2.3, 2.95) hosts
  the pair everywhere, 0.05 clear of both laws.
- **The hop gate keeps its proof.** A hop pins the climber at the flank
  face (4.70) while it falls; at fence 3.8 with the old body plan NO beast
  phase left it clear of the reach (measured: the autopilot timed out at
  900 ticks, 21 checks red). At 3.7 on the aligned plan the safe phase
  window reopens (topi ~6 ticks/cycle, bear ~7.5) and `hopSafe`'s clone
  dry-run finds it exactly. The shield rig's bearer moved inside the band:
  the quiet-window law keeps a beast off any body clear of the fence, so
  the old 2.8 placement could never be a death.
- **Proof.** `icecheck` 181/181 (baseline 162 + 19 new — THE TRAILHEAD
  PAIR pins order, side-by-side floor row, quiet window, re-seat through
  the mountain change, and the 600-tick idle law on all three mountains);
  `--mutate` 221/221, every mutant caught; `iceplay` 18/18 on real keys,
  zero page errors; lint trio + build green. Desktop 1280×720 and phone
  390×844@2x attract frames: red P1 and blue P2 side by side beside the
  hammer post, topi to their east.
- **README.** The totem bullet closes; the carrot bullet's phantom
  `SHIPPED (this PR)` becomes `SHIPPED (#12815)` so the picker stops
  phantom-kicking a shipped game.
- Merged via `scripts/forge-merge.sh`; issue #12825 closed by the PR's
  `Closes`.

## Open questions

None filed this session. No `waiting-jon` issues from lane d.

## Next

Ladder as usual: step 2 claims from the picker. Ice Climber's honest-gaps
list still carries four OPEN bullets (hammer-post readability, phone
portrait pads over the floor band, blizzard's quiet announce, dead WATCH
key) — the picker may offer the game again; the totem bullet is gone.
Lanes b/c/e hold #12818/#12819/#12807; building-qa holds #12823/#12814/
#11999 — untouched.

DEPTH: lane=d work=#12825 peak=213352 compactions=1