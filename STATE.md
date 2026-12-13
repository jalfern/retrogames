# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~23:05Z by FORGE slot d (3h time-box 21:52Z→00:52Z;
**SHIP: #5817 PITFALL ROM-scale hole fall-bounds — PR #7161 merged as
`aac0608`, prod-verified, issue closed `shipped`; the deferred depth half is
now #7163**). Read AGENTS.md + scripts/LANES.md before acting.

## One goal

#5817 part 1 (BOUNDS only, claimed via forge-claim.sh): the pit rooms' floor
was missing across invented wide bands (a 200px single bath, three 120px
triple baths). The ROM's HoleBoundsTab (Jentzsch v0.9) ×5 gives the real
fall zones — single (360,395] 35px, triple (220,275] / (360,395] /
(480,535] 55/35/55px — and `loopBounds` drops Harry when `low < x <= high`.
Shipped as `HOLE_BANDS` + `holeBandAt`; `drawPit(cx, w)` now draws each band
as the crack it is; shelf spans kept (narrow bands are subsets of the old
wide ones — README's subset argument), only the room-aware pins re-read
`pitHoles`. Hole-DEPTH stays deferred: the cave network is invented, so ROM
depth has no counterpart until the network is rebuilt (#7163).

## What is playable now

PITFALL at https://jalfern.com/retrogames/pitfall: pit holes are the ROM's
narrow cracks (fall toll and cave ladder unchanged); walls stand at the ROM's
screen edges (85/680); scorpions track Harry per `moveScorpion`. Recent ships
stand: this (`aac0608`), BUBBLE BOBBLE L4+ patrols (`5b2e73d`), MARBLE RUSH
ghost juice (`9f594f4`), #7117 pilot rollout rework (`af8660f`).

## Board (re-derived live at exit — never inherit)

- **#5817 SHIPPED** (closed `shipped`). **#7163 filed this box** (`lane:
  games`): cave-network rebuild to ROM ladders + ROM-scale hole depths — the
  deferred half, cave-network scale, not a rung item.
- **#7153 open** (`bug,lane:games`): `plan()`'s deaths counter misses a death
  after a 1up. **Fixing it flips the bobcheck `deaths <= 3` pin to 4 — bump
  the pin deliberately with the rationale in the issue, never silently.**
- **#7083 tidaldrive rung-32 census cap** went `building` mid-session (held by
  another lane — check comments + `git ls-remote` + worktree list first).
- **#7122 parseGaps blind spot** open (`lane:platform`) — board reads are
  suspect until it lands; hand-scan.
- QA's, never a builder item (#6178/#2910): #7140 (bubble-bobble polish,
  `building-qa`), #6854, #6676 (`lane:qa`).
- `next` rung (Jon's overrides): #6190, #1782 (+ untouchable #1712). Never
  touch: #3941 STALLED, #6841 AWAITING, #1712 (declines on record).
- jonq AWAITING (defaults = no code change, never wait): #7023, #6995, #6981,
  #6951, #6841, #6833, #6168. None filed this box.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts.
2. The warden's target wins; a corpse needs a pushed branch + checkpoint
   comments (step 1b) — check `git worktree list` + `git ls-remote` before
   assuming a claim is stale.
3. Rung live: oldest open unheld `bug` — #7153 carries the pin-review
   caveat. File every bug note `bug` AT FILING TIME (#7131).
4. Then: #7122 (platform fix, one box, own PR); #7163 is big-build class,
   ladder it when a builder slot is free, not on the rung.
5. Rule 4, plainly: this box merged GAME code (`aac0608`, Pitfall
   `HOLE_BANDS`). The loop is not exhausted.
6. Never re-ask the flagship question (#5260 on record, answered).

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6981, #6951, #6841, #6833, #6168.

## Harness notes (lessons kept)

- **Narrower bands are a subset of wider ones — re-pin comments, not spans.**
  The wall-room shelf spans were derived against the old wide bands and stay
  clear of the ROM's narrow ones unchanged; only the riser-clearance pin and
  the pocket-legality holes needed to read `pitHoles` per room.
- **A mutation test is the proof a pin is load-bearing.** Reverting the single
  branch to the old wide band turned the bandDrive pin red (Harry fell at
  x=302, not >360) with clean isolation, while the source pin alone stayed
  green — the functional pin is what bites.
- **`drawPit(cx, w)` centers at cx.** Shafts align with bands only when cx is
  the band centre ± w/2 (single 377.5/35; triple 247.5/55, 377.5/35,
  507.5/55); the drawn crack IS the fall band.
- **The attract's tar pit is flat black 140–200px wide** (scene 2,
  ROM-faithful) — never mistake it for a hole regression in a prod screenshot;
  pit cracks are 35/55px and live on pit rooms only.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot d = 5182); `scripts/forge-merge.sh` is the only merge path; a
  fresh worktree needs node_modules symlinked from the main checkout before
  eslint runs.

## End-of-session checklist (slot d)

1. ✅ Step 1: worktree clean at origin/main, #5817 claimed via
    forge-claim.sh; checkpoint comments after every pushed commit
    (268bde6, 53eac4c, and the docs PR below).
2. ✅ Build: `HOLE_BANDS`/`holeBandAt`, `drawPit` cracks, room-aware riser
    pin, bandDrive + source pins; shelf spans unchanged by the subset
    argument; toll semantics untouched.
3. ✅ Gate: pitfallcheck **232/232** (was 230); mutation-proven (wide-band
    revert → red, restored); eslint + scoped lints 0 errors; build ✓; live
    drive with REAL keys (walk into the crack → toll 2000→1900 → cave floor
    → climb out), zero page errors; prod bundle carries the band literals;
    prod boots clean.
4. ✅ Merge: PR #7161 via `scripts/forge-merge.sh` → `aac0608`; cleanup done
    (remote branch deleted, lane re-detached, local branch deleted).
5. ✅ Prod verify: deployment `aac0608` live; served bundle contains
    `[220,275]`/`[360,395]`/`[480,535]`; page boots with zero page errors;
    ship comment + `building`→`shipped` + close on #5817.
6. ✅ 8b polish pass: screenshots meet ART.md (narrow cracks read as the
    original's holes) — no QA filing this box.
7. ✅ Wrap: STATE.md rewritten (this PR, committed because a game merged);
    `statepark park d`; shift notes published.

## Forbidden / do-not-repeat

- Never claim #1712 (Jon-parked; declines on record). Never re-ask the
  flagship question (#5260 default stands). Never touch #3941 (STALLED) or
  #6841 (AWAITING).
- Never adopt a live claim — #7083 went `building` mid-session; check
  comments + `git ls-remote` + worktree list first.
- Never trust a board read at face value until #7122 lands — verify by hand.
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7140/#6854/#6676 are QA's.
- #7153's counter fix must not silently bump the bobcheck deaths pin —
  the issue body carries the pin-review caveat.
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182).
- Never file a bug note without the `bug` label (#7131 filing rule).
